import assert from "node:assert";
import { isValidIpv4, parsePrinterInput } from "../utils/printerIps.js";
assert(isValidIpv4("192.168.0.210"));
for (const bad of ["", "192.168.0", "192.168.0.256", "abc", "1.2.3.4.5", "192.168.0.210:9100"]) assert(!isValidIpv4(bad), bad);
assert.deepStrictEqual(parsePrinterInput({ ip: " 192.168.0.210 ", name: " Kitchen " }), { ip: "192.168.0.210", name: "Kitchen", active: true });
assert.strictEqual(parsePrinterInput({ ip: "10.0.0.5" }).name, "Printer");
assert.throws(() => parsePrinterInput({ ip: "nope" }), (e) => e.statusCode === 400);
console.log("restaurantPrinter.test.js OK");
