import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription, TimeoutError } from 'rxjs';

import { PageCardComponent } from '../../shared/components/page-card.component';
import { PaymentsApiService } from '../../features/booking/services/payments-api.service';
import { PaymentConfirmation } from '../../features/booking/models/booking.model';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-confirmation',
  standalone: true,
  imports: [PageCardComponent],
  template: `
    <app-page-card>

      @if (loading) {

        <div class="flex flex-col items-center gap-4 text-center">

          <div
            class="flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-xl text-slate-500"
          >
            ...
          </div>

          <h1 class="text-lg font-semibold text-slate-900">
            Confirmando pagamento...
          </h1>

          <p class="text-sm text-slate-500">
            Estamos verificando seu pagamento.
          </p>

        </div>

      } @else if (pending) {
        <div class="flex flex-col items-center gap-4 text-center">
          <div class="flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-xl text-slate-500">...</div>
          <h1 class="text-lg font-semibold text-slate-900">Confirmação pendente</h1>
          <p class="text-sm text-slate-500">{{ pendingMessage }}</p>
        </div>

      } @else if (unverified) {
        <div class="flex flex-col items-center gap-4 text-center">
          <h1 class="text-lg font-semibold text-slate-900">Pagamento ainda não verificado</h1>
          <p class="text-sm text-slate-500">Não conseguimos verificar o pagamento agora. Se você concluiu o checkout, aguarde a confirmação pelo WhatsApp.</p>
        </div>

      } @else if (errorMessage) {

        <div class="flex flex-col items-center gap-4 text-center">

          <div
            class="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-600"
          >
            !
          </div>

          <h1 class="text-lg font-semibold text-slate-900">
            {{ receivedPayment ? 'Não foi possível verificar a confirmação' : 'Não foi possível confirmar o pagamento' }}
          </h1>

          <p class="text-sm text-slate-500">
            {{ errorMessage }}
          </p>

        </div>

      } @else if (confirmation) {
        <div class="flex flex-col items-center gap-4 text-center">

          <div
            class="flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-2xl text-green-600"
          >
            ✓
          </div>

          <h1 class="text-lg font-semibold text-slate-900">
            {{ confirmation.hasAppointment ? 'Agendamento confirmado!' : 'Pagamento confirmado!' }}
          </h1>

          @if (confirmation.hasAppointment) {
          <p class="text-sm text-slate-500">
            Seu pagamento foi recebido e seu agendamento foi confirmado.
            Você receberá os detalhes pelo WhatsApp.
          </p>

          <p class="text-sm font-medium text-slate-700">
            Clique no botão abaixo para retornar ao WhatsApp.
          </p>

          <a
            [href]="whatsAppUrl"
            class="inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M12.04 2a9.84 9.84 0 0 0-8.43 14.91L2.05 22l5.21-1.52A9.95 9.95 0 1 0 12.04 2zm0 17.91a8.01 8.01 0 0 1-4.09-1.12l-.29-.17-3.09.9.92-3.01-.19-.31a7.9 7.9 0 1 1 6.74 3.71z"
              />
              <path
                d="M16.45 13.84c-.24-.12-1.43-.7-1.65-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.64-1.19-1.42-1.33-1.66-.14-.24-.01-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.69 2.58 4.1 3.62.57.25 1.02.39 1.37.5.58.18 1.1.16 1.51.1.46-.07 1.43-.58 1.63-1.15.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28z"
              />
            </svg>

            Abrir WhatsApp
          </a>
          } @else {
          <p class="text-sm text-slate-500">Seu pagamento foi confirmado.</p>
          }

          @if (confirmation.hasAppointment) {
          <dl class="mt-2 grid w-full grid-cols-2 gap-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
            <dt class="text-slate-500">
              Serviço
            </dt>
            <dd class="text-right font-medium">
              {{ confirmation.service }}
            </dd>
            <dt class="text-slate-500">
              Profissional
            </dt>
            <dd class="text-right font-medium">
              {{ confirmation.professional }}
            </dd>
            <dt class="text-slate-500">Horário da consulta</dt>
            <dd class="text-right font-medium">{{ officialSchedule }}</dd>
            @if (showLocalSchedule) {
              <dt class="text-slate-500">Seu horário local</dt>
              <dd class="text-right font-medium">{{ localSchedule }}</dd>
            }
          </dl>
          }
        </div>

      }

    </app-page-card>
  `,
})
export class ConfirmationComponent implements OnInit, OnDestroy {
  loading = true;
  pending = false;
  receivedPayment = false;
  hasAppointment = true;
  timedOut = false;
  unverified = false;
  errorMessage: string | null = null;
  confirmation: PaymentConfirmation | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private deadlineTimer: ReturnType<typeof setTimeout> | null = null;
  private request: Subscription | null = null;
  private destroyed = false;
  private deadline = 0;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly paymentsApi: PaymentsApiService
  ) {}

  ngOnInit(): void {
    const sessionId =
      this.route.snapshot.queryParamMap.get('session_id');

    if (!sessionId) {
      this.loading = false;
      this.errorMessage =
        'Sessão de pagamento não encontrada.';

      return;
    }
    this.deadline = Date.now() + environment.stripeConfirmation.pollingTimeoutMs;
    this.deadlineTimer = setTimeout(() => this.finishTimeout(), environment.stripeConfirmation.pollingTimeoutMs);
    this.confirmPayment(sessionId);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopPolling();
  }

  get pendingMessage(): string {
    if (this.hasAppointment) {
      return this.timedOut
        ? 'Pagamento recebido! A confirmação do seu agendamento permanece pendente.'
        : 'Pagamento recebido! Estamos confirmando seu agendamento. Aguarde alguns instantes.';
    }
    return this.timedOut
      ? 'Pagamento recebido! A confirmação permanece pendente.'
      : 'Pagamento recebido! Estamos finalizando a confirmação. Aguarde alguns instantes.';
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) clearTimeout(this.pollTimer);
    if (this.deadlineTimer !== null) clearTimeout(this.deadlineTimer);
    this.pollTimer = null;
    this.deadlineTimer = null;
    this.request?.unsubscribe();
    this.request = null;
  }

  private finishTimeout(): void {
    if (this.destroyed || this.confirmation || this.errorMessage) return;
    this.stopPolling();
    this.loading = false;
    if (this.pending) this.timedOut = true;
    else this.unverified = true;
  }

  private schedulePoll(sessionId: string): void {
    if (Date.now() >= this.deadline) {
      this.finishTimeout();
      return;
    }
    this.pollTimer = setTimeout(() => this.confirmPayment(sessionId),
      Math.min(environment.stripeConfirmation.pollingIntervalMs, this.deadline - Date.now()));
  }

  private confirmPayment(sessionId: string): void {
    if (this.destroyed || this.timedOut || Date.now() >= this.deadline) {
      this.finishTimeout();
      return;
    }
    this.request = this.paymentsApi.confirmStripePayment(sessionId).subscribe({

        next: (response) => {

          this.loading = false;
          if (!response.success || !response.data?.paid) {

            this.errorMessage =
              response.message ??
              'Não foi possível confirmar o pagamento.';
            this.stopPolling();

            return;
          }
          if (response.data.confirmationStatus === 'CONFIRMATION_PENDING') {
            this.receivedPayment = true;
            this.hasAppointment = response.data.hasAppointment;
            this.pending = true;
            this.schedulePoll(sessionId);
            return;
          }
          if (response.data.confirmationStatus !== 'CONFIRMED') {
            this.errorMessage = 'Estado da confirmação desconhecido.';
            this.stopPolling();
            return;
          }
          this.pending = false;
          this.receivedPayment = true;
          this.confirmation = response.data;
          this.stopPolling();
        },

        error: (err) => {
          if (err instanceof TimeoutError || [0, 429, 502, 503, 504].includes(err?.status)) {
            this.schedulePoll(sessionId);
            return;
          }
          this.loading = false;
          this.errorMessage =
            err?.error?.message ??
            'Não foi possível confirmar o pagamento.';
          this.pending = false;
          this.stopPolling();

        }

      });
  }

  formatDate(date: string | null): string {
    if (!date) {
      return '';
    }

    const [
      year,
      month,
      day
    ] = date.split('-');

    return `${day}/${month}/${year}`;
  }

  formatTime(time: string | null): string {
    if (!time) {
      return '';
    }

    return time.substring(0, 5);
  }

  browserTimeZone(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  }

  private formatZoned(instant: string, zone: string): string {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(instant));
    const part = (type: string) => parts.find(item => item.type === type)!.value;
    return `${part('day')}/${part('month')}/${part('year')}, ${part('hour')}:${part('minute')}`;
  }

  private zoneLabel(zone: string): string {
    switch (zone) {
      case 'America/Sao_Paulo': return 'horário de Brasília';
      case 'Europe/Lisbon': return 'horário de Portugal (continental)';
      case 'Europe/Paris': return 'horário da França (metropolitana)';
      default: return new Intl.DateTimeFormat('pt-BR', {
        timeZone: zone,
        timeZoneName: 'longGeneric',
      }).formatToParts(new Date(this.confirmation?.startInstant ?? Date.now()))
        .find(part => part.type === 'timeZoneName')!.value;
    }
  }

  get officialSchedule(): string {
    if (!this.confirmation) return '';
    const { startInstant, timeZone, date, time } = this.confirmation;
    const formatted = startInstant && timeZone
      ? this.formatZoned(startInstant, timeZone)
      : `${this.formatDate(date)}, ${this.formatTime(time)}`;
    return timeZone ? `${formatted} — ${this.zoneLabel(timeZone)}` : formatted;
  }

  get showLocalSchedule(): boolean {
    return !!(this.confirmation?.startInstant && this.confirmation.timeZone
      && this.formatZoned(this.confirmation.startInstant, this.confirmation.timeZone)
        !== this.formatZoned(this.confirmation.startInstant, this.browserTimeZone()));
  }

  get localSchedule(): string {
    if (!this.confirmation?.startInstant) return '';
    const zone = this.browserTimeZone();
    return `${this.formatZoned(this.confirmation.startInstant, zone)} — ${this.zoneLabel(zone)}`;
  }

  get whatsAppUrl(): string {
    const phoneNumber = this.confirmation?.phoneNumberChannel ?? '';
    return `https://wa.me/${phoneNumber.replace(/\D/g, '')}`;
  }
}
