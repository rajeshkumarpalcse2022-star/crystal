export type Role = "manager" | "employee";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}

export const SESSION_COOKIE = "cp_session";

/** Hardcoded directory: 1 manager + 20 employees. Demo password for every account. */
export const DEMO_PASSWORD = "demo1234";

export const MANAGER: AppUser = {
  id: "MGR-01",
  name: "Vikram Shetty",
  email: "vikram.shetty@crystal.in",
  password: DEMO_PASSWORD,
  role: "manager",
};

const EMPLOYEE_NAMES: string[] = [
  "Aarav Sharma",
  "Priya Nair",
  "Rohan Gupta",
  "Ananya Iyer",
  "Karthik Reddy",
  "Sneha Patil",
  "Aditya Joshi",
  "Divya Krishnan",
  "Rahul Verma",
  "Meera Chatterjee",
  "Siddharth Rao",
  "Kavya Menon",
  "Arjun Desai",
  "Neha Bhatt",
  "Vishal Kulkarni",
  "Ritika Sinha",
  "Manish Pandey",
  "Shreya Dutta",
  "Imran Sheikh",
  "Tanvi Malhotra",
];

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z ]/g, "").split(/\s+/).join(".");
}

export const EMPLOYEES: AppUser[] = EMPLOYEE_NAMES.map((name, index) => {
  const n = String(index + 1).padStart(2, "0");
  return {
    id: `EMP-${n}`,
    name,
    email: `${slug(name)}@crystal.in`,
    password: DEMO_PASSWORD,
    role: "employee" as const,
  };
});

export const ALL_USERS: AppUser[] = [MANAGER, ...EMPLOYEES];

export const EMPLOYEE_MAP: Record<string, AppUser> = Object.fromEntries(
  EMPLOYEES.map((e) => [e.id, e])
);

export function findUserByLogin(login: string): AppUser | undefined {
  const value = login.trim().toLowerCase();
  if (!value) return undefined;
  return ALL_USERS.find((u) => u.email.toLowerCase() === value || u.id.toLowerCase() === value);
}

export function isEmployeeId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(EMPLOYEE_MAP, id);
}

/** Public shape of a user (never leaks the password). */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export function toPublicUser(user: AppUser): PublicUser {
  const { id, name, email, role } = user;
  return { id, name, email, role };
}
