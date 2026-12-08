# Shifaa Backend

## PostgreSQL setup

1. Install PostgreSQL 17 and create a database:
   `createdb shifaa`
2. Copy `.env.example` to `.env` and set `DATABASE_URL`.
3. Run:
   `npm install`
   `npx prisma generate`
   `npx prisma migrate dev --name init`
   `npm run prisma:seed`
   `npm run dev`

The API listens on `http://localhost:4000` by default.

## Demo accounts

After running the seed, use `doctor1@shifaa.local` with password `Doctor@123` to open the doctor workspace. The seed also creates demo invoices and payments for recent visits that do not already have invoices. Demo invoice numbers start with `DEMO-`; rerunning the seed updates these records instead of duplicating them.

Doctors can create patient profiles from the Patients page. A doctor can view patients they registered or patients assigned to them through appointments.

These are development credentials and sample financial records. Change the password and remove sample data before using the system with real patient information.
