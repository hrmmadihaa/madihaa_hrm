/**
 * Format a date to DD MMM YYYY format (e.g., 15 Jan 2026)
 */
export const formatDate = (date: Date | string | any | undefined | null): string => {
  if (!date) return '';

  let d: Date;

  // Handle Firestore Timestamp
  if (date.toDate && typeof date.toDate === 'function') {
    d = date.toDate();
  } else if (typeof date === 'string') {
    d = new Date(date);
  } else if (date instanceof Date) {
    d = date;
  } else {
    return '';
  }

  if (isNaN(d.getTime())) return '';

  const day = String(d.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();

  return `${day} ${month} ${year}`;
};

/**
 * Format a date with time to DD MMM YYYY HH:mm format (e.g., 15 Jan 2026 14:30)
 */
export const formatDateTime = (date: Date | string | any | undefined | null): string => {
  if (!date) return '';

  let d: Date;

  // Handle Firestore Timestamp
  if (date.toDate && typeof date.toDate === 'function') {
    d = date.toDate();
  } else if (typeof date === 'string') {
    d = new Date(date);
  } else if (date instanceof Date) {
    d = date;
  } else {
    return '';
  }

  if (isNaN(d.getTime())) return '';

  const day = String(d.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');

  return `${day} ${month} ${year} ${hours}:${minutes}`;
};
