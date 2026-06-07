"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateOTP = generateOTP;
exports.hashOTP = hashOTP;
exports.verifyOTP = verifyOTP;
const crypto_1 = __importDefault(require("crypto"));
function generateOTP(length = 6) {
    const digits = '0123456789';
    let otp = '';
    for (let i = 0; i < length; i++) {
        otp += digits[Math.floor(Math.random() * digits.length)];
    }
    return otp;
}
function hashOTP(otp) {
    return crypto_1.default.createHash('sha256').update(otp).digest('hex');
}
function verifyOTP(otp, hashedOTP) {
    const hashedInput = hashOTP(otp);
    return hashedInput === hashedOTP;
}
//# sourceMappingURL=otp.js.map