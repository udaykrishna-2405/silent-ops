import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY;

// Initialize Resend only if API key is present
const resend = resendApiKey ? new Resend(resendApiKey) : null;

/**
 * Sends an email with the organization code.
 * @param email Recipient email
 * @param orgName Organization Name
 * @param orgCode Organization Access Code
 */
export async function sendOrgCreatedEmail(email: string, orgName: string, orgCode: string) {
    if (!resend) {
        console.log(`[Email Mock] To: ${email} | Subject: Welcome to ${orgName} | Code: ${orgCode}`);
        console.warn('RESEND_API_KEY is missing. Email logged to console.');
        return { success: true, mock: true };
    }

    try {
        const { data, error } = await resend.emails.send({
            from: 'SilentOps <onboarding@resend.dev>', // Update with your verified domain
            to: [email],
            subject: `Welcome to ${orgName} on SilentOps`,
            html: `
                <div style="font-family: sans-serif; max-w-md mx-auto; padding: 20px;">
                    <h2>Welcome to SilentOps!</h2>
                    <p>Your organization <strong>${orgName}</strong> has been created successfully.</p>
                    <p>Share this access code with your team members so they can join:</p>
                    <div style="background: #f4f4f5; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
                        <span style="font-size: 24px; font-weight: bold; letter-spacing: 2px; font-family: monospace;">${orgCode}</span>
                    </div>
                    <p>This code is unique to your organization.</p>
                    <hr style="margin: 20px 0; border: none; border-top: 1px solid #eaeaea;" />
                    <p style="color: #666; font-size: 12px;">SilentOps Security Platform</p>
                </div>
            `,
        });

        if (error) {
            console.error('Resend Email Error:', error);
            return { success: false, error };
        }

        return { success: true, data };
    } catch (error) {
        console.error('Email Service Exception:', error);
        return { success: false, error };
    }
}
