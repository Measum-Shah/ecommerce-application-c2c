import { connect, disconnect } from "../db.ts";
import { Audit } from "../models/audit.ts";
import { Session } from "../models/session.ts";
import { Shop } from "../models/shop.ts";
import { User } from "../models/user.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Say which account: npm run admin -- name@example.com");
  process.exit(1);
}
await connect();
const user = await User.findOne({ email });
if (!user) console.error(`No account uses ${email}. Join on the website first.`);
else if (await Shop.exists({ ownerId: user._id })) console.error("This account owns a shop. Admins need a separate account.");
else {
  user.role = "admin";
  user.emailVerifiedAt ??= new Date();
  await user.save();
  await Session.deleteMany({ userId: user._id });
  await Audit.create({ actorId: user._id, action: "admin.made", target: user.email, note: "From the command line" });
  console.log(`${email} is now an admin. Log in again to see the admin area.`);
}
await disconnect();
process.exit(0);
