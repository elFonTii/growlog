import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>

const KEYLEN = 64
const SALTLEN = 16
const SCHEME = "scrypt"

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(SALTLEN)
  const key = await scrypt(pin, salt, KEYLEN)
  return `${SCHEME}$${salt.toString("base64")}$${key.toString("base64")}`
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const parts = stored.split("$")
  if (parts.length !== 3 || parts[0] !== SCHEME) return false
  const salt = Buffer.from(parts[1], "base64")
  const expected = Buffer.from(parts[2], "base64")
  if (expected.length === 0) return false
  const actual = await scrypt(pin, salt, expected.length)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
