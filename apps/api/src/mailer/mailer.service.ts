import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MAIL_ADAPTER, type MailAdapter } from './mail-adapter.interface.js';

export interface MagicLinkEmailInput {
  to: string;
  url: string;
}

export interface InvitationEmailInput {
  to: string;
  familyName: string;
  url: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class MailerService {
  private readonly from: string;
  private readonly subjectPrefix: string;

  constructor(
    @Inject(MAIL_ADAPTER) private readonly adapter: MailAdapter,
    configService: ConfigService,
  ) {
    this.from = configService.getOrThrow<string>('MAIL_FROM');
    this.subjectPrefix = configService.get<string>('MAIL_SUBJECT_PREFIX') ?? '';
  }

  async sendMagicLinkEmail({ to, url }: MagicLinkEmailInput): Promise<void> {
    const safeUrl = escapeHtml(url);

    await this.send({
      to,
      subject: 'Connexion à Qui Offre Quoi',
      text: [
        'Bonjour,',
        '',
        'Cliquez sur ce lien pour vous connecter à Qui Offre Quoi :',
        url,
        '',
        "Ce lien expire dans 15 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.",
      ].join('\n'),
      html: [
        '<p>Bonjour,</p>',
        `<p>Cliquez sur ce lien pour vous connecter à Qui Offre Quoi : <a href="${safeUrl}">Me connecter</a></p>`,
        "<p>Ce lien expire dans 15 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>",
      ].join(''),
    });
  }

  async sendInvitationEmail({ to, familyName, url }: InvitationEmailInput): Promise<void> {
    const safeFamilyName = escapeHtml(familyName);
    const safeUrl = escapeHtml(url);

    await this.send({
      to,
      subject: `Invitation à rejoindre ${familyName}`,
      text: [
        'Bonjour,',
        '',
        `Vous avez été invité(e) à rejoindre la famille « ${familyName} » sur Qui Offre Quoi.`,
        '',
        "Cliquez sur ce lien pour accepter l'invitation :",
        url,
        '',
        'Ce lien expire dans 7 jours.',
      ].join('\n'),
      html: [
        '<p>Bonjour,</p>',
        `<p>Vous avez été invité(e) à rejoindre la famille « ${safeFamilyName} » sur Qui Offre Quoi.</p>`,
        `<p>Cliquez sur ce lien pour accepter l'invitation : <a href="${safeUrl}">Rejoindre la famille</a></p>`,
        '<p>Ce lien expire dans 7 jours.</p>',
      ].join(''),
    });
  }

  private async send(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    await this.adapter.sendMail({
      from: this.from,
      to: input.to,
      subject: `${this.subjectPrefix}${input.subject}`,
      html: input.html,
      text: input.text,
    });
  }
}
