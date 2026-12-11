export interface MailMessage {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface MailAdapter {
  sendMail(message: MailMessage): Promise<void>;
}

export const MAIL_ADAPTER = 'MAIL_ADAPTER';
