# 🐞 Bug Detective – Autonomous Python Debugging Agent

An AI-powered Python debugging system that automatically detects errors, identifies root causes, generates corrected code, and validates solutions using Docker-based execution.

## 🚀 Project Overview

Bug Detective is an Agentic AI application designed to simplify Python debugging. Instead of manually identifying and fixing errors, users can submit Python code and receive an AI-generated debugging report.

The system combines Python static analysis, a Large Language Model (LLM), and isolated code execution to analyze errors, suggest corrections, generate test cases, and verify the corrected code.

## ✨ Key Features

- **Automated Bug Detection:** Identifies syntax errors and potential code issues.
- **Root Cause Analysis:** Explains why an error occurred.
- **AI-Powered Code Correction:** Generates corrected Python code using an LLM.
- **Automated Test Generation:** Creates test cases for the corrected code.
- **Code Execution:** Executes Python code inside restricted Docker containers.
- **Solution Verification:** Runs generated test cases and reports whether they pass or fail.
- **Interactive Dashboard:** Provides a React-based interface to view debugging results.

## 📸 Project Screenshots

### Dashboard

<img src="https://github.com/user-attachments/assets/8f8a7783-1a14-4259-b559-03420f8f8526" width="950" alt="Bug Detective Dashboard" />

### Code Input, Bug Detection & Analysis

<img src="https://github.com/user-attachments/assets/a1562708-8e9f-4fc5-b407-d65045ffd321" width="950" alt="Python Code Input and Bug Analysis" />

### Corrected Code & Test Verification

<img width="950" height="443" alt="Screenshot 2026-12-12 223237" src="https://github.com/user-attachments/assets/d6ea2c48-1e4e-49a3-ac43-57a090ae09ee" />

<img width="951" height="432" alt="Screenshot 2026-12-13 174228" src="https://github.com/user-attachments/assets/1c7d523a-4187-474f-9b09-a9051de24131" />

<img width="953" height="432" alt="Screenshot 2026-12-13 174243" src="https://github.com/user-attachments/assets/09eb4e6a-893c-48ce-bda6-d6683d561c4d" />



## 🏗️ System Architecture

```text
             User
               |
               v
       React Frontend
               |
               v
        FastAPI Backend
               |
               v
       Python AST Analysis
               |
               v
       Original Code Execution
               |
               v
          Groq LLM
               |
       +-------+--------+
       |                |
       v                v
  Bug Analysis     Corrected Code
       |                |
       +-------+--------+
               |
               v
       Test Case Generation
               |
               v
       Docker Execution
               |
               v
       Verification Results
               |
               v
       React Dashboard
```

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Python | Backend logic and debugging |
| FastAPI | REST API development |
| Python AST | Static code analysis |
| Groq API | AI-powered bug analysis and correction |
| LLM (GPT-OSS 120B) | Code correction and test generation |
| Docker | Isolated code execution |
| React.js | Frontend development |
| Vite | Frontend development server |
| CSS | Dashboard styling |

## ⚙️ How It Works

1. **Code Submission:** The user enters Python code through the React dashboard.
2. **Static Analysis:** Python AST checks the code structure and identifies syntax-related issues.
3. **Original Execution:** The backend attempts to execute the submitted code inside a restricted Docker container.
4. **AI Analysis:** The Groq-hosted LLM analyzes the code and identifies the bug, root cause, and possible solution.
5. **Code Correction:** The LLM generates corrected code with an explanation.
6. **Test Generation:** The system generates test cases for the corrected code.
7. **Validation:** The backend executes the corrected code and generated test cases in Docker.
8. **Final Report:** The frontend displays the bug summary, root cause, corrected code, explanations, and verification results.

## 📁 Project Structure

```text
bug-detective-agent/
│
├── backend/
│   ├── main.py
│   ├── agent.py
│   ├── groq_client.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## 💻 Installation and Setup

### Prerequisites

- Python 3.10+
- Node.js and npm
- Docker Desktop
- Groq API key

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/bug-detective-ai-agent.git
cd bug-detective-ai-agent
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend folder and configure:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Start the backend:

```bash
uvicorn main:app --reload
```

Backend API: `http://127.0.0.1:8000`

API documentation: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

Ensure Docker Desktop is running before testing code execution.

## 🔌 API Endpoint

### POST `/debug`

Accepts Python source code and returns a debugging report.

**Request:**

```json
{
  "code": "def divide(a, b):\n    return a / b\n\nprint(divide(10, 0))"
}
```

**Response includes:**

- Bug summary
- Root cause
- Corrected code
- Explanation
- Generated test cases
- Execution details
- Verification status

## 🔐 Security Considerations

Submitted code is executed inside Docker containers with restrictions such as:

- Network access disabled.
- Memory and CPU limits.
- Execution timeouts.
- Read-only filesystem.
- Dropped Linux capabilities.
- Non-root execution.

These restrictions reduce execution risks but do not guarantee complete isolation or production-grade security.

## ⚠️ Current Limitations

- AI-generated corrections may not always be semantically correct.
- Generated test cases may not cover every edge case.
- Expected test outputs are currently generated by the same LLM, so verification is not fully independent.
- The application is a prototype and requires further security testing before production deployment.

## 🔮 Future Enhancements

- User authentication and debugging history.
- Support for additional programming languages.
- Independent test validation.
- More advanced static analysis.
- Downloadable debugging reports.
- Integration with GitHub repositories.

## 👩‍💻 Author

**Akshitha Bandi**  
B.Tech – Computer Science and Engineering (AI & ML)

---

*Built to explore Agentic AI, automated debugging, LLM integration, and secure code execution.*
