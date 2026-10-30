// The ways people ask for a detail, so "ifsc code", "a/c no" or "debit card no"
// find the field actually named "IFSC", "Account number" or "Card number".
// Search treats a field as also carrying every phrase of its concept.

export type FactConcept = {
  id: string;
  /** Lowercase; the first one is the suggested field name. */
  phrases: string[];
  /** Fields of this kind default to secret (kept off card previews). */
  secret?: boolean;
};

export const FACT_CONCEPTS: FactConcept[] = [
  { id: "account_number", phrases: ["account number", "account no", "a/c no", "a/c number", "ac no", "acc no", "acct no", "savings account number"], secret: true },
  { id: "ifsc", phrases: ["ifsc", "ifsc code", "ifs code"] },
  { id: "micr", phrases: ["micr", "micr code"] },
  { id: "branch", phrases: ["branch", "branch name", "home branch"] },
  { id: "customer_id", phrases: ["customer id", "cif", "cif number", "crn", "customer number", "client id"], secret: true },
  { id: "upi", phrases: ["upi id", "upi", "vpa"] },
  { id: "card_number", phrases: ["card number", "card no", "debit card number", "credit card number", "atm card number"], secret: true },
  { id: "cvv", phrases: ["cvv", "cvc", "cvv2", "security code", "card verification value"], secret: true },
  { id: "expiry", phrases: ["expiry", "expiry date", "exp date", "valid thru", "valid till", "valid upto", "valid until", "expires"] },
  { id: "name_on_card", phrases: ["name on card", "card holder", "cardholder name"] },
  { id: "pin", phrases: ["pin", "atm pin", "upi pin", "mpin", "t-pin"], secret: true },
  { id: "password", phrases: ["password", "passcode", "login password", "net banking password"], secret: true },
  { id: "username", phrases: ["username", "user id", "login id", "net banking id"] },
  { id: "aadhaar", phrases: ["aadhaar number", "aadhaar", "aadhar", "adhar", "uid", "uid number"], secret: true },
  { id: "pan", phrases: ["pan", "pan number", "pan no", "permanent account number"], secret: true },
  { id: "dl_number", phrases: ["licence number", "license number", "dl number", "dl no", "driving licence number"], secret: true },
  { id: "passport_number", phrases: ["passport number", "passport no"], secret: true },
  { id: "voter_id", phrases: ["voter id", "epic number", "epic no"], secret: true },
  { id: "uan", phrases: ["uan", "uan number", "pf uan", "universal account number"], secret: true },
  { id: "pf_number", phrases: ["pf number", "pf account number", "epf number", "member id"], secret: true },
  { id: "loan_account", phrases: ["loan account number", "loan account", "loan number", "loan no", "agreement number"], secret: true },
  { id: "emi", phrases: ["emi", "monthly instalment", "instalment", "installment"] },
  { id: "policy_number", phrases: ["policy number", "policy no"] },
  { id: "register_number", phrases: ["register number", "register no", "reg no", "registration number", "roll number", "roll no", "usn", "seat number", "hall ticket number"] },
  { id: "application_number", phrases: ["application number", "application no", "application id"] },
  { id: "employee_id", phrases: ["employee id", "emp id", "employee number", "staff id"] },
  { id: "dob", phrases: ["date of birth", "dob", "birth date", "birthday", "born"] },
  { id: "phone", phrases: ["phone", "mobile", "mobile number", "phone number", "contact number", "phone no"] },
  { id: "email", phrases: ["email", "e-mail", "email id", "mail id", "gmail"] },
  { id: "address", phrases: ["address", "home address", "permanent address", "residence"] },
  { id: "father", phrases: ["father's name", "father name", "father"] },
  { id: "mother", phrases: ["mother's name", "mother name", "mother"] },
  { id: "blood_group", phrases: ["blood group", "blood type"] },
  { id: "right_eye", phrases: ["right eye", "right eye power", "right eye prescription", "od", "right lens"] },
  { id: "left_eye", phrases: ["left eye", "left eye power", "left eye prescription", "os", "left lens"] },
  { id: "serial_number", phrases: ["serial number", "serial no", "s/n", "sn"] },
  { id: "issued", phrases: ["issued", "issue date", "date of issue", "issued on"] },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

const BY_PHRASE = new Map<string, FactConcept>();
for (const c of FACT_CONCEPTS) for (const p of c.phrases) BY_PHRASE.set(p, c);

/** The concept a field name belongs to: an exact phrase, or a phrase it ends with ("SBI account number"). */
export function conceptOf(key: string): FactConcept | undefined {
  const k = norm(key).replace(/[.:]+$/, "");
  const exact = BY_PHRASE.get(k);
  if (exact) return exact;
  let best: { c: FactConcept; len: number } | undefined;
  for (const [phrase, c] of BY_PHRASE) {
    if (phrase.length >= 3 && (k.endsWith(` ${phrase}`) || k.startsWith(`${phrase} `)) && phrase.length > (best?.len ?? 0)) {
      best = { c, len: phrase.length };
    }
  }
  return best?.c;
}

/** The text search matches a field name against: the name plus its concept's phrases. */
export function keySearchText(key: string): string {
  const c = conceptOf(key);
  return c ? `${key} ${c.phrases.join(" ")}` : key;
}

/** Whether a field with this name should default to secret. */
export function suggestsSecret(key: string): boolean {
  return Boolean(conceptOf(key)?.secret);
}

/** Field names to offer while typing ("Add info"). */
export const SUGGESTED_KEYS: string[] = FACT_CONCEPTS.map((c) =>
  c.phrases[0].replace(/\b(ifsc|micr|upi|cvv|pan|uan|pin|dob|emi|id|pf|dl|usn|vpa|crn|cif)\b/g, (m) => m.toUpperCase()).replace(/^./, (m) => m.toUpperCase())
);
