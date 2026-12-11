import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { db } from './db.js';

async function main() {
  const passwordHash = await bcrypt.hash('Password@123', 10);

  const users = [
    { name: 'Demo Client', email: 'client@ticketmono.dev', passwordHash, role: 'CLIENT' as const },
    { name: 'Demo Support', email: 'support@ticketmono.dev', passwordHash, role: 'SUPPORT' as const },
    { name: 'Second Support', email: 'support2@ticketmono.dev', passwordHash, role: 'SUPPORT'  as const },
  ];

  for (const user of users) {
    const existing = await db.orm.public.User.where({ email: user.email }).select('id').first();
    if (!existing) {
      await db.orm.public.User.create(user);
    }
  }

  console.log('Seeded users (idempotent)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.close();
  });
