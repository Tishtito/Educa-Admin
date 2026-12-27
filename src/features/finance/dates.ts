/** Today in Kenya, as YYYY-MM-DD: the API refuses dates after its own school day. */
export const schoolToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
