// utils/printerIps.js — validation for the reference list of printers kept on
// RestaurantProfile.printerIps (Admin → Profile → Printers). This list is for
// reference only; the print-service reads its own printers.config.json.
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export const isValidIpv4 = (v) => IPV4.test(String(v || "").trim());

// Returns { ip, name, active } or throws an Error with statusCode 400.
export const parsePrinterInput = (body = {}) => {
  const ip = String(body.ip ?? "").trim();
  if (!isValidIpv4(ip)) {
    const e = new Error("Enter a valid IPv4 address, e.g. 192.168.0.210");
    e.statusCode = 400;
    throw e;
  }
  const name = String(body.name ?? "").trim().slice(0, 60) || "Printer";
  return { ip, name, active: body.active === undefined ? true : body.active === true };
};
