import { expect, test } from "bun:test"

import { registerFormSchema } from "./schema"

const validBuyer = {
  firstName: "Dana",
  lastName: "Cohen",
  email: "dana@store.il",
  password: "Secret1!",
  phone: "0501234567",
  companyName: "Dana Retail Ltd",
  jobTitle: "Procurement",
  taxId: "514123456",
}

test("VAT / tax ID is required on buyer register", () => {
  const empty = registerFormSchema.safeParse({ ...validBuyer, taxId: "" })
  const spaces = registerFormSchema.safeParse({ ...validBuyer, taxId: "   " })
  expect(empty.success).toBe(false)
  expect(spaces.success).toBe(false)
  expect(registerFormSchema.parse(validBuyer).taxId).toBe("514123456")
})
