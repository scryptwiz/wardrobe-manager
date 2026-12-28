import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Writable } from "node:stream";

const baseUrl = process.env.NEON_AUTH_BASE_URL;
const email = process.env.OWNER_EMAIL;
if (!baseUrl || !email) {
  console.error("Set NEON_AUTH_BASE_URL and OWNER_EMAIL in .env.local first.");
  process.exit(1);
}

let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: stdin, output, terminal: Boolean(stdin.isTTY) });
const name = (await rl.question("Name: ")).trim() || email;
let password = process.env.OWNER_PASSWORD;
if (!password) {
  stdout.write("Password (8+ characters, hidden): ");
  muted = true;
  password = await rl.question("");
  stdout.write("\n");
}
rl.close();

if (password.length < 8) {
  console.error("Use a password of at least 8 characters.");
  process.exit(1);
}

const url = new URL("sign-up/email", baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
const response = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", origin: process.env.APP_ORIGIN || "http://localhost:3000" },
  body: JSON.stringify({ email, password, name }),
});

if (!response.ok) {
  console.error(`Could not create the owner account: ${await response.text()}`);
  process.exit(1);
}
console.log(`Created the owner account for ${email}.`);
