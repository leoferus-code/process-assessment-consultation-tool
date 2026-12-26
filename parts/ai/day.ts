// The day of a moment, where this person is. The server writes world time, and in the evening that can be tomorrow already.
export const dayHere = (moment: string): string => { const d = new Date(moment); return Number.isNaN(+d) ? moment : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
