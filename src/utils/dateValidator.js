/**
 * Helper validasi format tanggal & bulan agar input query/param yang salah
 * ditolak dengan 400 Bad Request, bukan error Postgres 500.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const isValidDateFormat = (dateStr) => {
  if (!DATE_REGEX.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
};

const isValidMonthFormat = (monthStr) => MONTH_REGEX.test(monthStr);

const getMonthRange = (monthStr) => {
  const startOfMonth = `${monthStr}-01`;
  const [year, m] = monthStr.split('-').map(Number);
  const nextMonth = m === 12 ? `${year + 1}-01-01` : `${year}-${String(m + 1).padStart(2, '0')}-01`;
  return { startOfMonth, nextMonth };
};

module.exports = {
  isValidDateFormat,
  isValidMonthFormat,
  getMonthRange,
};
