import { dayDate } from "./days";

const long = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const short = new Intl.DateTimeFormat("en-US", { weekday: "short" });
export const longDay = (day: string) => long.format(dayDate(day));
export const shortDay = (day: string) => short.format(dayDate(day));
