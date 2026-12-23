const nodemailer = require("nodemailer");

let transporter;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "Gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }
  return transporter;
};

const sendViaGmail = async ({ to, subject, html }) => {
  await getTransporter().sendMail({
    from: `"e-commerce" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};



module.exports = sendViaGmail; 