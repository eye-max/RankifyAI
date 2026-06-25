const nodemailer = require("nodemailer");

function buildTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function scoreColor(score) {
  if (score >= 75) return "#1a7f37"; // green
  if (score >= 50) return "#9a6700"; // amber
  return "#cf222e"; // red
}

function renderHtml({ candidate, score, fileName }) {
  const skillsList = (arr) =>
    arr && arr.length
      ? `<ul style="margin:4px 0 0 0;padding-left:20px;">${arr
          .map((s) => `<li>${s}</li>`)
          .join("")}</ul>`
      : `<p style="margin:4px 0 0 0;color:#666;">None</p>`;

  return `
  <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1a1a1a;">
    <h2 style="margin-bottom:4px;">Rankify — Resume Screening Summary</h2>
    <p style="color:#666;margin-top:0;">Source file: ${fileName}</p>

    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr>
        <td style="padding:12px;background:#f6f8fa;border-radius:8px;">
          <strong>Candidate:</strong> ${candidate.name || "Unknown"}<br/>
          <strong>Email:</strong> ${candidate.email || "Not found"}<br/>
          <strong>Phone:</strong> ${candidate.phone || "Not found"}<br/>
          <strong>Years of experience:</strong> ${
            candidate.years_of_experience ?? "Unknown"
          }
        </td>
      </tr>
    </table>

    <h3 style="margin-bottom:4px;">
      Overall Score:
      <span style="color:${scoreColor(score.overall_score)};">${score.overall_score}/100</span>
      &nbsp;<span style="font-size:13px;color:#666;">(${score.experience_fit})</span>
    </h3>
    <p style="background:#f6f8fa;padding:10px;border-radius:8px;">${score.reasoning}</p>

    <div style="display:flex;gap:24px;margin-top:12px;">
      <div style="flex:1;">
        <strong>Matched Skills</strong>
        ${skillsList(score.matched_skills)}
      </div>
      <div style="flex:1;">
        <strong>Missing Skills</strong>
        ${skillsList(score.missing_skills)}
      </div>
    </div>

    ${
      score.red_flags && score.red_flags.length
        ? `<div style="margin-top:16px;padding:10px;background:#fff1f0;border:1px solid #ffccc7;border-radius:8px;">
            <strong style="color:#cf222e;">Red Flags</strong>
            ${skillsList(score.red_flags)}
          </div>`
        : ""
    }

    <h4 style="margin-top:24px;">Skills (from resume)</h4>
    ${skillsList(candidate.skills)}

    <p style="margin-top:24px;color:#999;font-size:12px;">
      Generated automatically by AI Resume Screening Automation.
    </p>
  </div>`;
}

async function sendHrSummary({ candidate, score, fileName }) {
  const transporter = buildTransporter();
  const html = renderHtml({ candidate, score, fileName });

  const info = await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: process.env.HR_EMAIL,
    subject: `Rankify: ${candidate.name || fileName} — Score ${score.overall_score}/100`,
    html,
  });

  return info;
}

module.exports = { sendHrSummary };
