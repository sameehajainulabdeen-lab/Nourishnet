import nodemailer from 'nodemailer';

const DEFAULT_SUPPORT_EMAIL = 'sameehajainulabdeen@gmail.com';

function createTransporter() {
    const user = process.env.SMTP_USER || process.env.SUPPORT_EMAIL || DEFAULT_SUPPORT_EMAIL;
    const pass = process.env.SMTP_PASS;

    if (!user || !pass) {
        return null;
    }

    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    return nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass,
        },
    });
}

export async function sendSupportTicketEmail(ticket: {
    _id: string;
    name: string;
    email: string;
    category: string;
    priority: string;
    subject: string;
    message: string;
}) {
    const supportAddress = process.env.SUPPORT_EMAIL || DEFAULT_SUPPORT_EMAIL;
    const fromAddress = process.env.SMTP_FROM || `"NourishNet Support" <${supportAddress}>`;
    const transporter = createTransporter();

    if (!transporter) {
        return { sent: false, reason: 'SMTP_PASS not configured in .env', to: supportAddress };
    }

    try {
        await transporter.sendMail({
            from: fromAddress,
            to: supportAddress,
            replyTo: ticket.email,
            subject: `[NourishNet Support - ${ticket.priority}] ${ticket.subject}`,
            text: `New Support Ticket Received\n\nTicket ID: ${ticket._id}\nFrom: ${ticket.name} (${ticket.email})\nCategory: ${ticket.category}\nPriority: ${ticket.priority}\n\nMessage:\n${ticket.message}\n`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
                    <h2 style="color: #059669; margin-top: 0;">NourishNet Support Ticket</h2>
                    <p><strong>Ticket ID:</strong> ${ticket._id}</p>
                    <p><strong>From:</strong> ${ticket.name} (${ticket.email})</p>
                    <p><strong>Category:</strong> ${ticket.category} | <strong>Priority:</strong> ${ticket.priority}</p>
                    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
                    <p><strong>Subject:</strong> ${ticket.subject}</p>
                    <p style="white-space: pre-line; background: #f8fafc; padding: 12px; border-radius: 8px;">${ticket.message}</p>
                </div>
            `,
        });

        return { sent: true, to: supportAddress };
    } catch (err: any) {
        console.warn('Nodemailer support alert warning:', err?.message);
        return { sent: false, reason: err?.message || 'SMTP send failed', to: supportAddress };
    }
}

export async function sendSupportReplyEmail(params: {
    toEmail: string;
    recipientName: string;
    subject: string;
    status: string;
    adminResponse: string;
}) {
    const supportAddress = process.env.SUPPORT_EMAIL || DEFAULT_SUPPORT_EMAIL;
    const fromAddress = process.env.SMTP_FROM || `"NourishNet Support" <${supportAddress}>`;
    const transporter = createTransporter();

    if (!transporter) {
        return { sent: false, reason: 'SMTP_PASS not configured in .env', to: params.toEmail };
    }

    try {
        await transporter.sendMail({
            from: fromAddress,
            to: params.toEmail,
            replyTo: supportAddress,
            subject: `Re: ${params.subject} [Status: ${params.status}]`,
            text: `Hi ${params.recipientName},\n\nOur support team updated your ticket "${params.subject}" (${params.status}):\n\n${params.adminResponse}\n\nRegards,\nNourishNet Support (${supportAddress})`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
                    <h2 style="color: #059669; margin-top: 0;">Support Response — NourishNet</h2>
                    <p>Hi <strong>${params.recipientName}</strong>,</p>
                    <p>Your ticket <strong>"${params.subject}"</strong> has been updated to <strong>${params.status}</strong>.</p>
                    <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 12px; margin: 16px 0; border-radius: 6px;">
                        <p style="margin: 0; white-space: pre-line;">${params.adminResponse}</p>
                    </div>
                    <p style="font-size: 12px; color: #64748b;">Need further help? Reply directly to this email (${supportAddress}).</p>
                </div>
            `,
        });
        return { sent: true, to: params.toEmail };
    } catch (err: any) {
        console.warn('Nodemailer reply email warning:', err?.message);
        return { sent: false, reason: err?.message || 'SMTP reply send failed', to: params.toEmail };
    }
}
