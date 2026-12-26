// The calendars, as data. When a company changes its address, change it here and nowhere else. Read on December 25, 2026.
export interface Service {
  id: string; name: string; way: "address" | "file" | "subscribe";
  address?: string; other?: string; // other: a second address that takes the same fields. To switch, change the two around.
  fixed?: Record<string, string>; fields?: { title: string; details: string; dates?: string; start?: string; end?: string; zones?: string[]; allDay?: string }; form?: "basic" | "extended"; // how a time is written
  official: boolean; from: string; known: string; // does the company itself describe this? Where was it read, and what is uncertain?
}
export const SERVICES: Service[] = [
  { id: "google", name: "Google Calendar, for Android phones", way: "address", address: "https://calendar.google.com/calendar/render", other: "https://calendar.google.com/calendar/r/eventedit", fixed: { action: "TEMPLATE" }, fields: { title: "text", details: "details", dates: "dates", zones: ["stz", "etz"] }, form: "basic",
    official: true, from: "https://developers.google.com/workspace/calendar/api/concepts/inviting-attendees-to-events", known: "Google describes these fields for the address /calendar/r/eventedit. It doesn't describe /calendar/render, or an event for a whole day. Others report that on Android only /render opens the event filled in, so that one is used. Both are tried on a real phone in the final test." },
  { id: "apple", name: "Apple Calendar, for iPhone, iPad and Mac", way: "file", official: false, from: "https://support.apple.com/en-us/102301", known: "Apple describes adding a calendar by its address. No page was found that describes opening a single event file from Safari. The file itself follows the open standard." },
  { id: "outlook", name: "Outlook, with your own account", way: "address", address: "https://outlook.live.com/calendar/deeplink/compose", fixed: { path: "/calendar/action/compose", rru: "addevent" }, fields: { title: "subject", details: "body", start: "startdt", end: "enddt", allDay: "allday" }, form: "extended",
    official: false, from: "https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/outlook-web.md", known: "Microsoft doesn't describe this address. Others tried it out in August 2026." },
  { id: "outlook-work", name: "Outlook, for work or school", way: "address", address: "https://outlook.office.com/calendar/deeplink/compose", fixed: { path: "/calendar/action/compose", rru: "addevent" }, fields: { title: "subject", details: "body", start: "startdt", end: "enddt", allDay: "allday" }, form: "extended",
    official: false, from: "https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/outlook-web.md", known: "Microsoft doesn't describe this address, and it stopped working for some people in 2023. Newer guides use outlook.cloud.microsoft. This is the least certain of the four." },
  { id: "file", name: "Any other calendar", way: "file", official: true, from: "https://www.rfc-editor.org/rfc/rfc5545", known: "The open standard for calendar files. It always works as the backup." },
  { id: "keep", name: "Keep my calendar up to date", way: "subscribe", official: true, from: "https://support.microsoft.com/office/cff1429c-5af6-41ec-a5b4-74f2c278e98c", known: "Microsoft: about every 3 hours for personal accounts and 6 for work, and it can take more than 24. Google's help says how to add an address, not how often it looks. Apple doesn't say either." },
];
// Which button comes first on which device. The first line that fits wins.
export const FIRST: { device: RegExp; service: string }[] = [
  { device: /android|cros/i, service: "google" }, { device: /iphone|ipad|ipod|mac os x|macintosh|macos/i, service: "apple" }, { device: /windows/i, service: "outlook" },
];
// All buttons, with the one for this device first. What the person used last time comes before that.
export function buttonsFor(device: string, last?: string): Service[] {
  const first = SERVICES.find(s => s.id === last) ?? SERVICES.find(s => s.id === FIRST.find(f => f.device.test(device))?.service) ?? SERVICES.find(s => s.id === "file")!;
  return [first, ...SERVICES.filter(s => s !== first)];
}
