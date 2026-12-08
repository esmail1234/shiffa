import { PrismaClient, Role, Gender, AppointmentStatus, PaymentMethod, InvoiceStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const passwordHash = await bcrypt.hash('Admin@123', 12)
  const manager = await prisma.user.upsert({
    where: { email: 'manager@shifaa.local' },
    update: {},
    create: { email: 'manager@shifaa.local', username: 'manager', fullName: 'محمد العلي', phone: '0500000001', role: Role.MANAGER, passwordHash }
  })

  const specialties = await Promise.all([
    prisma.specialty.upsert({ where: { name: 'الجلدية' }, update: {}, create: { name: 'الجلدية', description: 'طب الجلدية والتجميل' } }),
    prisma.specialty.upsert({ where: { name: 'القلب' }, update: {}, create: { name: 'القلب', description: 'أمراض القلب والأوعية' } }),
    prisma.specialty.upsert({ where: { name: 'الأطفال' }, update: {}, create: { name: 'الأطفال', description: 'طب الأطفال' } })
  ])

  for (const [index, specialty] of specialties.entries()) {
    const email = `doctor${index + 1}@shifaa.local`
    const doctorPasswordHash = await bcrypt.hash('Doctor@123', 12)
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash: doctorPasswordHash },
      create: { email, username: `doctor${index + 1}`, fullName: ['د. ليلى محمد', 'د. أحمد حسن', 'د. سامي جمال'][index], role: Role.DOCTOR, passwordHash: doctorPasswordHash }
    })
    const doctor = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, specialtyId: specialty.id, licenseNumber: `LIC-100${index + 1}`, consultationFee: '300.00' }
    })
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      await prisma.doctorSchedule.upsert({
        where: { doctorId_dayOfWeek_startTime: { doctorId: doctor.id, dayOfWeek, startTime: '09:00' } },
        update: {},
        create: { doctorId: doctor.id, dayOfWeek, startTime: '09:00', endTime: '17:00', slotLength: 30 }
      })
    }
    await prisma.service.upsert({
      where: { doctorId: doctor.id },
      update: { price: doctor.consultationFee },
      create: {
        doctorId: doctor.id,
        specialtyId: specialty.id,
        name: `كشف — ${user.fullName}`,
        description: `سعر كشف ${user.fullName}`,
        price: doctor.consultationFee
      }
    })
  }

  const patientUser = await prisma.user.upsert({
    where: { email: 'patient@shifaa.local' },
    update: {},
    create: { email: 'patient@shifaa.local', username: 'patient', fullName: 'سارة أحمد', role: Role.PATIENT, passwordHash }
  })
  await prisma.patient.upsert({
    where: { userId: patientUser.id },
    update: {},
    create: { userId: patientUser.id, nationalId: '1000000001', gender: Gender.FEMALE, medicalHistory: 'لا يوجد', allergies: 'لا يوجد', chronicConditions: 'لا يوجد' }
  })

  await prisma.user.upsert({
    where: { email: 'reception@shifaa.local' },
    update: {},
    create: { email: 'reception@shifaa.local', username: 'reception', fullName: 'موظف الاستقبال', role: Role.RECEPTIONIST, passwordHash }
  })

  for (const drug of [
    { name: 'باراسيتامول', unit: 'أقراص' },
    { name: 'أموكسيسيلين', unit: 'كبسولات' },
    { name: 'إيبوبروفين', unit: 'أقراص' }
  ]) {
    await prisma.drug.upsert({
      where: { name: drug.name },
      update: {},
      create: drug
    })
  }

  const recentVisits = await prisma.visit.findMany({
    where: { visitedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
    include: { doctor: { include: { services: { where: { isActive: true } } } } },
    orderBy: { visitedAt: 'desc' },
    take: 4
  })
  const demoPayments = [
    { fraction: 1, method: PaymentMethod.CASH },
    { fraction: 0.5, method: PaymentMethod.CARD },
    { fraction: 0, method: PaymentMethod.CASH },
    { fraction: 1, method: PaymentMethod.CARD }
  ]

  for (const [index, visit] of recentVisits.entries()) {
    const existingInvoice = await prisma.invoice.findFirst({ where: { visitId: visit.id } })
    if (existingInvoice && !existingInvoice.invoiceNumber.startsWith('DEMO-')) continue

    const service = visit.doctor.services[0]
    if (!service) continue

    const total = Number(service.price)
    const paymentAmount = Math.round(total * demoPayments[index % demoPayments.length].fraction * 100) / 100
    const invoiceNumber = `DEMO-${visit.id}`
    const invoiceStatus = paymentAmount >= total ? InvoiceStatus.PAID : paymentAmount > 0 ? InvoiceStatus.PARTIAL : InvoiceStatus.UNPAID
    const invoice = await prisma.invoice.upsert({
      where: { invoiceNumber },
      update: {
        patientId: visit.patientId,
        visitId: visit.id,
        subtotal: total,
        total,
        status: invoiceStatus,
        createdAt: visit.visitedAt,
        items: {
          deleteMany: {},
          create: { serviceId: service.id, quantity: 1, unitPrice: total, lineTotal: total }
        }
      },
      create: {
        invoiceNumber,
        patientId: visit.patientId,
        visitId: visit.id,
        subtotal: total,
        total,
        status: invoiceStatus,
        createdAt: visit.visitedAt,
        items: { create: { serviceId: service.id, quantity: 1, unitPrice: total, lineTotal: total } }
      }
    })

    const paymentId = `demo-payment-${visit.id}`
    if (paymentAmount > 0) {
      await prisma.payment.upsert({
        where: { id: paymentId },
        update: {
          invoiceId: invoice.id,
          receivedById: manager.id,
          amount: paymentAmount,
          method: demoPayments[index % demoPayments.length].method,
          reference: invoiceNumber,
          paidAt: visit.visitedAt
        },
        create: {
          id: paymentId,
          invoiceId: invoice.id,
          receivedById: manager.id,
          amount: paymentAmount,
          method: demoPayments[index % demoPayments.length].method,
          reference: invoiceNumber,
          paidAt: visit.visitedAt
        }
      })
    } else {
      await prisma.payment.deleteMany({ where: { id: paymentId } })
    }
  }

  console.log(`Seed complete. Manager ID: ${manager.id}`)
}

main().finally(() => prisma.$disconnect())
