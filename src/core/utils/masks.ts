export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
export const STRONG_PASSWORD_HINT =
  "Mínimo 8 caracteres com 1 letra maiúscula, 1 minúscula, 1 número e 1 caractere especial.";

export function onlyDigits(value?: string | null): string {
  return (value ?? "").replace(/\D/g, "");
}

export function cleanCnpj(value?: string | null): string {
  return (value ?? "").replace(/[.\-/]/g, "").trim().toUpperCase();
}

export function maskCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function maskCnpj(value: string): string {
  const c = value.replace(/[^0-9a-zA-Z]/g, "").toUpperCase().slice(0, 14);
  return c
    .replace(/^([0-9A-Z]{2})([0-9A-Z])/, "$1.$2")
    .replace(/^([0-9A-Z]{2})\.([0-9A-Z]{3})([0-9A-Z])/, "$1.$2.$3")
    .replace(/\.([0-9A-Z]{3})([0-9A-Z])/, ".$1/$2")
    .replace(/([0-9A-Z]{4})([0-9]{1,2})$/, "$1-$2");
}

export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  }
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export function maskCep(value: string): string {
  return onlyDigits(value).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}

export function maskPlate(value: string): string {
  return value.replace(/[^0-9a-zA-Z]/g, "").toUpperCase().slice(0, 7);
}

export function formatCpf(value?: string | null): string {
  if (!value) return "—";
  return maskCpf(value);
}

export function formatCnpj(value?: string | null): string {
  if (!value) return "—";
  return maskCnpj(value);
}

export function formatPhone(value?: string | null): string {
  if (!value) return "—";
  return maskPhone(value);
}

export function isValidCpf(cpfValue: string): boolean {
  const d = onlyDigits(cpfValue);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i);
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  if (check !== Number(d[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(d[i]) * (11 - i);
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === Number(d[10]);
}

/**
 * Valida CNPJ tradicional e o novo CNPJ Alfanumérico (IN RFB nº 2.229/2024).
 */
export function isValidCnpj(cnpjValue: string): boolean {
  const cleaned = cleanCnpj(cnpjValue);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cleaned)) return false;
  if (/^(\d)\1{13}$/.test(cleaned)) return false;

  const val = (ch: string) => ch.charCodeAt(0) - 48;

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let s1 = 0;
  for (let i = 0; i < 12; i++) s1 += val(cleaned[i]!) * w1[i]!;
  const r1 = s1 % 11;
  const dv1 = r1 < 2 ? 0 : 11 - r1;
  if (Number(cleaned[12]) !== dv1) return false;

  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let s2 = 0;
  for (let i = 0; i < 12; i++) s2 += val(cleaned[i]!) * w2[i]!;
  s2 += dv1 * w2[12]!;
  const r2 = s2 % 11;
  const dv2 = r2 < 2 ? 0 : 11 - r2;
  return Number(cleaned[13]) === dv2;
}
