// Sample buggy programs the user can load into the editor as input.
// (These are inputs only — every result shown in the UI comes from the backend.)

export const SAMPLES = [
  {
    id: 'zero-division',
    label: 'Average of an empty list (ZeroDivisionError)',
    code: `def calculate_average(numbers):
    total = 0
    for n in numbers:
        total += n
    return total / len(numbers)


def main():
    scores = [88, 92, 79, 95]
    print("Average:", calculate_average(scores))

    empty = []
    print("Average of empty list:", calculate_average(empty))


main()
`,
  },
  {
    id: 'off-by-one',
    label: 'Find the maximum (IndexError)',
    code: `def find_max(values):
    max_value = values[0]
    for i in range(1, len(values) + 1):
        if values[i] > max_value:
            max_value = values[i]
    return max_value


print(find_max([3, 9, 2, 7]))
`,
  },
  {
    id: 'type-error',
    label: 'Shopping cart total (TypeError)',
    code: `def add_item(item, items=[]):
    items.append(item)
    return items


def total_price(prices):
    total = 0
    for p in prices:
        total += p
    return total


cart = add_item("5")
cart = add_item(10, cart)
print("Total:", total_price(cart))
`,
  },
];
