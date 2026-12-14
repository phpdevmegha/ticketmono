import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { db } from './db.js';

type Role = 'CLIENT' | 'SUPPORT';

async function upsertUser(name: string, email: string, role: Role, passwordHash: string) {
  const existing = await db.orm.public.User.where({ email }).first();
  if (existing) return;

  await db.orm.public.User.create({
    name,
    email,
    passwordHash,
    role,
  });
}

async function main() {
  // Demo password for local development only. 
  const passwordHash = await bcrypt.hash('Password@123', 10);

  await upsertUser('Demo Client', 'client@ticketmono.dev', 'CLIENT', passwordHash);
  await upsertUser('Demo Support', 'support@ticketmono.dev', 'SUPPORT', passwordHash);
  await upsertUser('Second Support', 'support2@ticketmono.dev', 'SUPPORT', passwordHash);

  console.log('Seeded users (idempotent)');
}   

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.runtime().close();
  });