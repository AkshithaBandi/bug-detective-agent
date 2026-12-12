
import ast
import json
import tempfile
import subprocess
from pathlib import Path

from groq_client import get_groq_response


# ==========================================
# TOOL 1: PYTHON CODE ANALYZER
# ==========================================

def analyze_code(code: str):

    try:
        tree = ast.parse(code)

        functions = [
            node.name for node in ast.walk(tree)
            if isinstance(
                node,
                (ast.FunctionDef, ast.AsyncFunctionDef)
            )
        ]

        imports = [
            alias.name
            for node in ast.walk(tree)
            if isinstance(node, ast.Import)
            for alias in node.names
        ]

        issues = []

        for node in ast.walk(tree):

            if isinstance(node, ast.ExceptHandler):
                if node.type is None:
                    issues.append(
                        "Bare except clause found."
                    )

            if isinstance(node, ast.Call):
                if isinstance(node.func, ast.Name):
                    if node.func.id == "eval":
                        issues.append(
                            "Use of eval() detected."
                        )

        return {
            "syntax_valid": True,
            "functions": functions,
            "imports": imports,
            "issues": issues
        }

    except SyntaxError as error:

        return {
            "syntax_valid": False,
            "error": str(error),
            "line": error.lineno
        }


# ==========================================
# TOOL 2: DOCKER PYTHON EXECUTOR
# ==========================================

def run_python(code: str):

    if not isinstance(code, str) or not code.strip():
        return {
            "success": False,
            "error": "No code provided."
        }

    if len(code) > 20000:
        return {
            "success": False,
            "error": "Code exceeds 20 KB limit."
        }

    try:

        with tempfile.TemporaryDirectory() as temp_dir:

            file_path = Path(temp_dir) / "main.py"

            file_path.write_text(
                code,
                encoding="utf-8"
            )

            command = [
                "docker", "run", "--rm",
                "--network", "none",
                "--memory", "128m",
                "--cpus", "0.5",
                "--pids-limit", "64",
                "--read-only",
                "--tmpfs", "/tmp:rw,noexec,nosuid,size=16m",
                "--cap-drop", "ALL",
                "--security-opt", "no-new-privileges",
                "--user", "65534:65534",
                "--mount",
                f"type=bind,source={temp_dir},target=/workspace,readonly",
                "--workdir", "/tmp",
                "--env", "PYTHONDONTWRITEBYTECODE=1",
                "python:3.12-slim",
                "python", "-I", "/workspace/main.py"
            ]

            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=8
            )

            return {
                "success": result.returncode == 0,
                "output": result.stdout[-4000:],
                "error": result.stderr[-4000:],
                "exit_code": result.returncode
            }

    except subprocess.TimeoutExpired:

        return {
            "success": False,
            "error": "Execution timed out after 8 seconds."
        }

    except FileNotFoundError:

        return {
            "success": False,
            "error": "Docker is not installed or not running."
        }

    except Exception as error:

        return {
            "success": False,
            "error": str(error)
        }


# ==========================================
# AGENT TOOL DEFINITIONS
# ==========================================

TOOLS = [

    {
        "type": "function",
        "function": {
            "name": "analyze_code",
            "description": (
                "Analyze Python code for syntax errors "
                "and potential programming issues."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {
                        "type": "string",
                        "description": "Python source code"
                    }
                },
                "required": ["code"]
            }
        }
    },

    {
        "type": "function",
        "function": {
            "name": "run_python",
            "description": (
                "Execute Python code inside a restricted "
                "Docker container and return output or errors."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {
                        "type": "string",
                        "description": "Python code to execute"
                    }
                },
                "required": ["code"]
            }
        }
    }

]


# ==========================================
# TOOL EXECUTION HANDLER
# ==========================================

def execute_tool(name, arguments):

    if name == "analyze_code":
        return analyze_code(arguments["code"])

    elif name == "run_python":
        return run_python(arguments["code"])

    return {
        "success": False,
        "error": "Unknown tool requested."
    }


# ==========================================
# MAIN AUTONOMOUS DEBUGGING AGENT
# ==========================================


def debug_agent(code: str):

    # STEP 1: Static analysis
    analysis = analyze_code(code)

    if not analysis["syntax_valid"]:
        return {
            "success": False,
            "report": {
                "bug_summary": "Syntax error detected",
                "root_cause": analysis.get("error"),
                "corrected_code": code,
                "verification_status": "NOT_TESTED",
                "execution_output": "",
                "execution_error": analysis.get("error"),
                "explanation": []
            }
        }

    # STEP 2: Execute original code
    original_execution = run_python(code)

    # STEP 3: Ask Groq for correction and test cases
    messages = [
        {
            "role": "system",
            "content": """
You are Bug Detective, an autonomous Python debugging agent.

Fix the submitted code while preserving its intended functionality.

Generate:
1. Bug summary.
2. Root cause.
3. Complete corrected Python code.
4. Explanation.
5. At least three test cases with Python code and expected output.

Return ONLY valid JSON in this structure:

{
    "bug_summary": "",
    "root_cause": "",
    "corrected_code": "",
    "explanation": [],
    "test_cases": [
        {
            "name": "",
            "test_code": "",
            "expected_output": ""
        }
    ]
}

Do not use tools.
Do not use Markdown fences.
Test cases must cover normal and edge-case inputs.
"""
        },
        {
            "role": "user",
            "content": (
                f"Original code:\n{code}\n\n"
                f"Static analysis:\n{json.dumps(analysis)}\n\n"
                f"Original execution:\n"
                f"{json.dumps(original_execution)}"
            )
        }
    ]

    # STEP 4: Get Groq response
    response = get_groq_response(messages=messages)

    content = response.choices[0].message.content or ""

    try:
        import re

        match = re.search(r"\{.*\}", content, re.DOTALL)

        if not match:
            raise ValueError("JSON not found")

        report = json.loads(match.group())

        corrected_code = report["corrected_code"]
        test_cases = report["test_cases"]

        if not isinstance(corrected_code, str):
            raise ValueError("Invalid corrected code")

        if not isinstance(test_cases, list) or not test_cases:
            raise ValueError("No test cases generated")

    except (ValueError, KeyError, json.JSONDecodeError):

        return {
            "success": False,
            "report": {
                "bug_summary": "Unable to parse Groq response",
                "root_cause": content,
                "corrected_code": code,
                "verification_status": "NOT_TESTED",
                "execution_output": "",
                "execution_error": "Invalid AI response",
                "explanation": []
            },
            "original_execution": original_execution
        }

    # STEP 5: Validate corrected syntax
    corrected_analysis = analyze_code(corrected_code)

    if not corrected_analysis["syntax_valid"]:
        return {
            "success": False,
            "report": {
                **report,
                "verification_status": "FAILED",
                "execution_output": "",
                "execution_error": "Corrected code contains syntax errors."
            },
            "original_execution": original_execution
        }

    # STEP 6: Execute corrected code
    final_execution = run_python(corrected_code)

    # STEP 7: Execute generated test cases
    test_results = []

    for test in test_cases[:5]:

        test_code = (
            corrected_code
            + "\n\n"
            + test["test_code"]
        )

        actual = run_python(test_code)

        expected = str(test["expected_output"]).strip()
        actual_output = actual.get("output", "").strip()

        passed = (
            actual.get("success", False)
            and actual_output == expected
        )

        test_results.append({
            "name": test.get("name", "Test"),
            "expected_output": expected,
            "actual_output": actual_output,
            "passed": passed
        })

    # STEP 8: Calculate verification status
    all_tests_passed = (
        len(test_results) > 0
        and all(test["passed"] for test in test_results)
    )

    verification_status = (
        "PASSED"
        if final_execution["success"] and all_tests_passed
        else "FAILED"
    )

    report["verification_status"] = verification_status
    report["execution_output"] = final_execution.get("output", "")
    report["execution_error"] = final_execution.get("error", "")
    report["test_results"] = test_results

    return {
        "success": True,
        "report": report,
        "execution_attempts": 2 + len(test_results),
        "original_execution": original_execution,
        "final_execution": final_execution,
        "test_results": test_results
    }
