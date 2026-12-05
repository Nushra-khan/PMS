import { type ClassValue, clsx } from "clsx";
import { format } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(value?: string) {
  if (!value) {
    return "Not scheduled";
  }

  return format(new Date(value), "dd MMM yyyy");
}

export function formatDateTime(value?: string) {
  if (!value) {
    return "Not available";
  }

  return format(new Date(value), "dd MMM yyyy, hh:mm a");
}

export function titleCase(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

/** "Due today", "Due in 3 days", "5 days overdue". */
export function describeDue(daysLeft: number) {
  if (daysLeft === 0) return "Due today";
  if (daysLeft === 1) return "Due tomorrow";
  if (daysLeft > 1) return `Due in ${daysLeft} days`;
  const overdue = Math.abs(daysLeft);
  return `${overdue} day${overdue === 1 ? "" : "s"} overdue`;
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}
