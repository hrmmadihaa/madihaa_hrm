/**
 * Format a date to DD MMMM YYYY format (e.g., 18 March 2025)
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
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();

  return `${day} ${month} ${year}`;
};

/**
 * Format a date with time to DD MMMM YYYY HH:mm format (e.g., 18 March 2025 14:30)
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
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');

  return `${day} ${month} ${year} ${hours}:${minutes}`;
};
