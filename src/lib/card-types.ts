import {
  CreditCard,
  IdCard,
  Landmark,
  UserRound,
  ShieldCheck,
  Car,
  Home,
  HeartPulse,
  GraduationCap,
  User,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import type { CardType } from "@/db/schema";

export const CARD_TYPE_META: Record<
  CardType,
  { label: string; plural: string; icon: LucideIcon; tone: string }
> = {
  personal: {
    label: "Personal",
    plural: "Personal details",
    icon: UserRound,
    tone: "bg-pink-500/12 text-pink-700 dark:text-pink-300",
  },
  id_doc: {
    label: "ID Document",
    plural: "ID Documents",
    icon: IdCard,
    tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
  bank: {
    label: "Bank",
    plural: "Banking",
    icon: Landmark,
    tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  payment_card: {
    label: "Payment card",
    plural: "Payment cards",
    icon: CreditCard,
    tone: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
  },
  insurance: {
    label: "Insurance",
    plural: "Insurance",
    icon: ShieldCheck,
    tone: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  },
  vehicle: {
    label: "Vehicle",
    plural: "Vehicles",
    icon: Car,
    tone: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  },
  property: {
    label: "Property",
    plural: "Property",
    icon: Home,
    tone: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
  },
  medical: {
    label: "Medical",
    plural: "Medical",
    icon: HeartPulse,
    tone: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
  education: {
    label: "Education",
    plural: "Education",
    icon: GraduationCap,
    tone: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  },
  contact: {
    label: "Contact",
    plural: "Contacts",
    icon: User,
    tone: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
  },
  note: {
    label: "Note",
    plural: "Notes",
    icon: StickyNote,
    tone: "bg-stone-500/14 text-stone-700 dark:text-stone-300",
  },
};

// Fields a new card of these types starts with (the form pre-fills them; empty
// rows are dropped on save). Secret ones are encrypted in the browser.
export const CARD_TEMPLATES: Partial<Record<CardType, { key: string; isSecret: boolean }[]>> = {
  personal: [
    { key: "Full name", isSecret: false },
    { key: "Date of birth", isSecret: false },
    { key: "Phone", isSecret: false },
    { key: "Email", isSecret: false },
    { key: "Address", isSecret: false },
  ],
  bank: [
    { key: "Account holder", isSecret: false },
    { key: "Account number", isSecret: true },
    { key: "IFSC", isSecret: false },
    { key: "Branch", isSecret: false },
    { key: "Customer ID", isSecret: true },
  ],
  payment_card: [
    { key: "Bank", isSecret: false },
    { key: "Card type", isSecret: false },
    { key: "Network", isSecret: false },
    { key: "Name on card", isSecret: false },
    { key: "Card number", isSecret: true },
    { key: "Expiry", isSecret: false },
    { key: "CVV", isSecret: true },
  ],
};
