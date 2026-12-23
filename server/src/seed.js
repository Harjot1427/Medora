import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  User,
  Patient,
  Doctor,
  Appointment,
  Medicine,
  Invoice,
  LabOrder,
  Message,
  Clinic,
} from "./models/index.js";
import { today } from "./controllers/dashboard.js";
if (!process.env.MONGODB_URI) throw Error("Set MONGODB_URI in .env first.");
await mongoose.connect(process.env.MONGODB_URI);
const reset = process.argv.includes("--reset");
if (process.env.NODE_ENV === "production") {
  await mongoose.disconnect();
  throw Error("Seeding demo credentials is disabled in production.");
}
if ((await User.exists({})) && !reset) {
  console.log(
    "Database already contains users. Use --reset only for disposable demo data.",
  );
  await mongoose.disconnect();
  process.exit(0);
}
if (reset) {
  if (process.env.NODE_ENV === "production")
    throw Error("Do not reset a production database.");
  for (const model of [
    User,
    Patient,
    Doctor,
    Appointment,
    Medicine,
    Invoice,
    LabOrder,
    Message,
    Clinic,
  ])
    await model.deleteMany({});
}
for (const model of [
  User,
  Patient,
  Doctor,
  Appointment,
  Medicine,
  Invoice,
  LabOrder,
  Message,
  Clinic,
])
  await model.init();
const password = await bcrypt.hash("admin123", 12);
const users = await User.create([
  { name: "Aarav Mehta", email: "admin@medora.com", password, role: "Admin" },
  {
    name: "Dr. Priya Sharma",
    email: "doctor@medora.com",
    password,
    role: "Doctor",
  },
  {
    name: "Neha Kapoor",
    email: "reception@medora.com",
    password,
    role: "Receptionist",
  },
  {
    name: "Dr. Arjun Patel",
    email: "arjun@medora.com",
    password,
    role: "Doctor",
  },
]);
const departments = [
  "Cardiology",
  "General Medicine",
  "Orthopedics",
  "Pediatrics",
  "Dermatology",
  "Neurology",
  "ENT",
  "Radiology",
];
const doctorNames = [
  "Priya Sharma",
  "Arjun Patel",
  "Meera Rao",
  "Kabir Joshi",
  "Ananya Gupta",
  "Rohan Shah",
  "Ishita Verma",
  "Dev Malhotra",
  "Sana Khan",
  "Vikram Singh",
];
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const doctors = await Doctor.create(
  doctorNames.map((name, i) => ({
    fullName: "Dr. " + name,
    specialty: departments[i % departments.length],
    email: name.toLowerCase().replace(" ", ".") + "@example.test",
    phone: "90000000" + String(i + 10),
    consultationFee: 600 + (i % 4) * 200,
    availabilityDays: days,
    status: i === 9 ? "On Leave" : "Active",
    ...(i === 0
      ? { userId: users[1]._id }
      : i === 1
        ? { userId: users[3]._id }
        : {}),
  })),
);
const names = [
  "Aditi Verma",
  "Rohan Malhotra",
  "Simran Kaur",
  "Arjun Bhatia",
  "Meera Gupta",
  "Vikram Sethi",
  "Anjali Sharma",
  "Kabir Singh",
  "Neha Patel",
  "Ishaan Rao",
  "Sana Kapoor",
  "Rahul Khanna",
  "Ananya Jain",
  "Dev Shah",
  "Kavya Nair",
  "Aman Gill",
  "Manpreet Kaur",
  "Jaspreet Singh",
  "Nisha Mehta",
  "Aditya Joshi",
  "Diya Kapoor",
  "Kunal Sharma",
  "Maya Das",
  "Siddharth Reddy",
  "Riya Saini",
  "Harleen Kaur",
  "Parth Verma",
  "Ayesha Khan",
  "Karan Bedi",
  "Ira Sen",
  "Puneet Sood",
  "Tara Roy",
  "Sahil Arora",
  "Pooja Lal",
  "Reyansh Bose",
  "Naina Bhat",
  "Ishita Walia",
  "Ravi Kumar",
  "Gurleen Kaur",
  "Samar Chopra",
];
const patients = await Patient.create(
  names.map((fullName, i) => ({
    fullName,
    age: 19 + ((i * 7) % 63),
    gender: i % 2 ? "Male" : "Female",
    phone: "911000" + String(1000 + i),
    email: fullName.toLowerCase().replace(" ", ".") + "@example.test",
    address: ["Amritsar, Punjab", "Chandigarh", "Ludhiana"][i % 3],
    bloodGroup: ["A+", "B+", "O+", "AB+", "O-"][i % 5],
    allergies: i % 9 === 0 ? "Penicillin" : "None reported",
    medicalNotes: i % 7 === 0 ? "Routine follow-up recommended." : "",
    createdAt: new Date(Date.now() - i * 86400000),
  })),
);
const dateAt = (n) => {
  const d = new Date(today() + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const types = ["Consultation", "Follow-up", "Lab Test", "Emergency"];
const slots = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "13:00",
  "14:00",
  "14:30",
  "15:00",
  "16:00",
  "16:30",
];
const docs = [];
let k = 0;
for (let d = -29; d <= 7; d++) {
  let n = d === 0 ? 12 : d > 0 ? 3 : 5 + (((d + 30) * 7) % 12);
  for (let j = 0; j < n; j++) {
    const doctor = doctors[j % 9],
      patient = patients[(k * 7 + j) % patients.length];
    docs.push({
      patientId: patient._id,
      doctorId: doctor._id,
      department: doctor.specialty,
      date: dateAt(d),
      timeSlot: slots[j % slots.length],
      type: types[k % 10 < 5 ? 0 : k % 10 < 8 ? 1 : k % 10 === 8 ? 2 : 3],
      status:
        d < 0
          ? k % 11 === 0
            ? "Cancelled"
            : "Completed"
          : [
              "Confirmed",
              "Pending",
              "Confirmed",
              "Completed",
              "Confirmed",
              "Cancelled",
            ][j % 6],
      notes: j % 5 === 0 ? "Routine consultation." : "",
    });
    k++;
  }
}
const appointments = await Appointment.create(docs);
const meds = [
  ["Paracetamol 500mg", "Analgesic", 240, 3],
  ["Amoxicillin 250mg", "Antibiotic", 85, 12],
  ["Cetirizine 10mg", "Antihistamine", 8, 6],
  ["Metformin 500mg", "Antidiabetic", 156, 5],
  ["Pantoprazole 40mg", "Gastrointestinal", 60, 8],
  ["Vitamin D3", "Supplement", 12, 18],
  ["Amlodipine 5mg", "Cardiovascular", 95, 7],
  ["Ibuprofen 400mg", "Analgesic", 5, 4],
  ["Salbutamol Inhaler", "Respiratory", 24, 150],
  ["ORS Sachet", "Hydration", 90, 10],
  ["Azithromycin 500mg", "Antibiotic", 7, 30],
  ["Insulin Glargine", "Antidiabetic", 16, 380],
];
await Medicine.create(
  meds.map(([name, category, quantity, unitPrice], i) => ({
    name,
    category,
    quantity,
    unitPrice,
    batchNumber: "MD-" + (1001 + i),
    expiryDate: dateAt(i === 2 ? 15 : i === 6 ? -2 : 60 + i * 17),
    lowStockThreshold: 10,
  })),
);
const paid = appointments
  .filter((a) => a.status === "Completed")
  .filter((_, i) => i % 3 !== 2);
await Invoice.create(
  paid.map((a, i) => {
    const dr = doctors.find((x) => String(x._id) === String(a.doctorId));
    const items = [
      {
        description: "Consultation",
        quantity: 1,
        unitPrice: dr.consultationFee,
      },
      ...(i % 3 === 0
        ? [{ description: "Diagnostic test", quantity: 1, unitPrice: 900 }]
        : []),
    ];
    const paymentStatus =
      i % 9 === 0 ? "Overdue" : i % 7 === 0 ? "Pending" : "Paid";
    return {
      invoiceNumber: "INV-" + String(1001 + i),
      patientId: a.patientId,
      appointmentId: a._id,
      items,
      totalAmount: items.reduce((s, x) => s + x.unitPrice * x.quantity, 0),
      paymentStatus,
      paymentMethod:
        paymentStatus === "Paid" ? ["UPI", "Cash", "Card"][i % 3] : "Unpaid",
      paymentDate:
        paymentStatus === "Paid" ? new Date(a.date + "T10:00:00Z") : undefined,
      dueDate: a.date,
    };
  }),
);
await LabOrder.create(
  [
    "Complete Blood Count",
    "Lipid Profile",
    "Liver Function Test",
    "Thyroid Panel",
    "Blood Glucose",
    "Urine Analysis",
    "Kidney Function Test",
    "Chest X-ray",
  ].map((testName, i) => ({
    testName,
    patientId: patients[i]._id,
    doctorId: doctors[i % 9]._id,
    date: dateAt(-i),
    sampleStatus: ["Pending", "In Progress", "Completed"][i % 3],
    reportNotes:
      i % 3 === 2
        ? "Sample processing completed. Review with the ordering physician."
        : "",
  })),
);
await Clinic.create({
  name: "Medora Medical Center",
  address: "Amritsar, Punjab, India",
  phone: "+91 1800 555 0120",
  email: "hello@medora.example",
  currency: "INR",
  totalBeds: 40,
  occupiedBeds: 12,
});
await Message.create([
  {
    senderId: users[1]._id,
    recipientId: users[0]._id,
    body: "Good morning! The cardiology schedule has been updated for today.",
  },
  {
    senderId: users[0]._id,
    recipientId: users[1]._id,
    body: "Thanks Dr. Sharma. Please let reception know if any slots open up.",
  },
  {
    senderId: users[2]._id,
    recipientId: users[0]._id,
    body: "Three patients are waiting for confirmations. Could you review the appointment list?",
  },
]);
console.log(
  `Seeded ${patients.length} patients, ${doctors.length} doctors, ${appointments.length} appointments. Demo: admin@medora.com / admin123`,
);
await mongoose.disconnect();
