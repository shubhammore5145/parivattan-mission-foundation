import { handleDonationsRequest } from "../server/donationHandler.js";

export default async function handler(req, res) {
  return handleDonationsRequest(req, res);
}
