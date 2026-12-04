import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminApiService, TenantConfig } from './admin-api.service';
import { TenantAdminComponent } from './tenant-admin.component';

describe('TenantAdminComponent Stripe Account ID', () => {
  let component: TenantAdminComponent;
  let api: jasmine.SpyObj<AdminApiService>;
  const tenant: TenantConfig = {
    id: 7, tenantName: 'Empresa', tenantId: 'tenant-1', tenantGateway: 'STRIPE',
    timeZone: 'Europe/Lisbon', phoneNumberChannel: null, apiIdLinka: null,
    googleAuthMode: 'OAUTH_LINKA', paymentRequired: true,
    apiBearerLinkaConfigured: false, stripeAccountId: 'acct_Test123',
    stripeApiKeyConfigured: true, stripeWebhookSecretConfigured: true,
    agentSecretConfigured: false, paymentLinkExpirationMinutes: 30, availabilityDaysAhead: 30,
    createdAt: '', updatedAt: '',
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['list', 'get', 'update', 'create', 'logout']);
    api.list.and.returnValue(of({ success: true, data: {
      content: [], number: 0, totalPages: 0, totalElements: 0,
    }, message: null }));
    api.get.and.returnValue(of({ success: true, data: tenant, message: null }));
    await TestBed.configureTestingModule({
      imports: [TenantAdminComponent],
      providers: [
        { provide: AdminApiService, useValue: api },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']) },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(TenantAdminComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads existing account and preserves omitted secrets in payload', () => {
    api.update.and.returnValue(of({ success: true, data: tenant, message: null }));
    component.open('tenant-1', 'edit');
    expect(component.form.controls.stripeAccountId.value).toBe('acct_Test123');
    expect(component.form.controls.stripeApiKey.value).toBe('');
    expect(component.form.controls.stripeWebhookSecret.value).toBe('');
    component.save();
    expect(api.update).toHaveBeenCalledWith('tenant-1', jasmine.objectContaining({
      stripeAccountId: 'acct_Test123', stripeApiKey: '', stripeWebhookSecret: '',
    }));
    expect(Object.keys(api.update.calls.mostRecent().args[1])).not.toContain('currency');
  });

  it('rejects malformed account and displays backend mismatch', () => {
    component.open('tenant-1', 'edit');
    component.form.controls.stripeAccountId.setValue('wrong-id');
    component.save();
    expect(api.update).not.toHaveBeenCalled();

    component.form.controls.stripeAccountId.setValue('acct_Test123');
    api.update.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { message: 'Stripe Account ID não corresponde à Stripe API Key.' },
    })));
    component.save();
    expect(component.error).toBe('Stripe Account ID não corresponde à Stripe API Key.');
  });

  it('omits empty account ID for legacy tenants', () => {
    const legacy = { ...tenant, stripeAccountId: null };
    api.get.and.returnValue(of({ success: true, data: legacy, message: null }));
    api.update.and.returnValue(of({ success: true, data: legacy, message: null }));
    component.open('tenant-1', 'edit');
    component.save();
    expect(api.update).toHaveBeenCalledWith('tenant-1', jasmine.objectContaining({
      stripeAccountId: undefined, stripeApiKey: '', stripeWebhookSecret: '',
    }));
  });

  it('starts new tenants with 30 days and 30 minutes', () => {
    api.create.and.returnValue(of({ success: true, data: tenant, message: null }));
    component.newTenant();
    expect(component.form.controls.availabilityDaysAhead.value).toBe(30);
    expect(component.form.controls.paymentLinkExpirationMinutes.value).toBe(30);
    component.form.patchValue({ tenantName: 'Empresa', tenantId: 'novo', tenantGateway: 'ASAAS' });
    component.save();
    expect(api.create).toHaveBeenCalledWith(jasmine.objectContaining({
      availabilityDaysAhead: 30, paymentLinkExpirationMinutes: 30,
    }));
    expect(Object.keys(api.create.calls.mostRecent().args[0])).not.toContain('currency');
  });

  it('loads and saves existing availability and payment deadline', () => {
    const configured = { ...tenant, availabilityDaysAhead: 60, paymentLinkExpirationMinutes: 45 };
    api.get.and.returnValue(of({ success: true, data: configured, message: null }));
    api.update.and.returnValue(of({ success: true, data: configured, message: null }));
    component.open('tenant-1', 'edit');
    expect(component.form.controls.availabilityDaysAhead.value).toBe(60);
    expect(component.form.controls.paymentLinkExpirationMinutes.value).toBe(45);
    component.save();
    expect(api.update).toHaveBeenCalledWith('tenant-1', jasmine.objectContaining({
      availabilityDaysAhead: 60, paymentLinkExpirationMinutes: 45,
    }));
  });

  it('enforces integer limits and keeps payment deadline when payment is disabled', () => {
    const configured = { ...tenant, paymentLinkExpirationMinutes: 45 };
    api.get.and.returnValue(of({ success: true, data: configured, message: null }));
    api.update.and.returnValue(of({ success: true, data: configured, message: null }));
    component.open('tenant-1', 'edit');
    component.form.controls.availabilityDaysAhead.setValue(366);
    component.save();
    expect(api.update).not.toHaveBeenCalled();
    component.form.controls.availabilityDaysAhead.setValue(30);
    component.form.controls.paymentLinkExpirationMinutes.setValue(30.5);
    component.save();
    expect(api.update).not.toHaveBeenCalled();
    component.form.controls.paymentLinkExpirationMinutes.setValue(45);
    component.form.controls.paymentRequired.setValue(false);
    component.save();
    expect(api.update).toHaveBeenCalledWith('tenant-1', jasmine.objectContaining({
      paymentRequired: false, paymentLinkExpirationMinutes: 45,
    }));
  });
});
