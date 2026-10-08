import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingError, defaultAiSettings, defaultHours, localParts, validateBusiness, validateService } from '../src/lib/booking.ts';

const business = { id: 'business-a', name: 'Test Salon', industry: 'salon', timezone: 'Africa/Addis_Ababa', currency: 'ETB', phone: '', opening_hours: defaultHours, ...defaultAiSettings };
const service = { id: 'service-a', business_id: business.id, name: 'Haircut', duration_minutes: 30, price: 400, active: true };
const appointment = { id: 'new', business_id: business.id, service_id: service.id, customer_name: 'Test Customer', customer_phone: '+251911000000', starts_at: '2026-10-08T06:00:00.000Z', ends_at: '2026-10-08T06:30:00.000Z', status: 'scheduled', notes: '' };
const workspace = { business, services: [service], appointments: [] };
const now = Date.parse('2026-10-07T00:00:00Z');

test('valid opening-time appointment in Addis time zone', () => {
  assert.equal(bookingError(workspace, appointment, now), null);
  assert.equal(localParts(appointment.starts_at, business.timezone).time, '09:00');
});
test('rejects past, invalid and excessively distant dates', () => {
  for (const starts_at of ['2026-10-06T06:00:00Z', 'invalid', '2028-10-08T06:00:00Z']) assert.match(bookingError(workspace, { ...appointment, starts_at }, now), /future/);
});
test('rejects cross-business and inactive services', () => {
  assert.match(bookingError(workspace, { ...appointment, business_id: 'business-b' }, now), /active service/);
  assert.match(bookingError({ ...workspace, services: [{ ...service, active: false }] }, appointment, now), /active service/);
  assert.match(bookingError({ ...workspace, services: [{ ...service, business_id: 'business-b' }] }, appointment, now), /active service/);
});
test('rejects overlap but permits adjacent bookings and cancelled slots', () => {
  const existing = { ...appointment, id: 'existing' };
  assert.match(bookingError({ ...workspace, appointments: [existing] }, appointment, now), /overlaps/);
  assert.equal(bookingError({ ...workspace, appointments: [{ ...existing, status: 'cancelled' }] }, appointment, now), null);
  assert.equal(bookingError({ ...workspace, appointments: [existing] }, { ...appointment, starts_at: '2026-10-08T06:30:00Z', ends_at: '2026-10-08T07:00:00Z' }, now), null);
});
test('rejects closed days and bookings ending after closing', () => {
  assert.match(bookingError(workspace, { ...appointment, starts_at: '2026-10-11T06:00:00Z', ends_at: '2026-10-11T06:30:00Z' }, now), /opening hours/);
  assert.match(bookingError(workspace, { ...appointment, starts_at: '2026-10-08T14:45:00Z', ends_at: '2026-10-08T15:15:00Z' }, now), /opening hours/);
});
test('validates customer details, service duration and weekly settings', () => {
  assert.match(bookingError(workspace, { ...appointment, customer_phone: 'x' }, now), /phone/);
  assert.match(bookingError(workspace, { ...appointment, ends_at: '2026-10-08T07:00:00Z' }, now), /duration/);
  assert.equal(validateBusiness(business), null);
  assert.match(validateBusiness({ ...business, opening_hours: [] }), /seven/);
  assert.equal(validateService(service), null);
  assert.match(validateService({ ...service, duration_minutes: 0 }), /Duration/);
});test('validates AI receptionist settings', () => {
  assert.equal(validateBusiness({ ...business, industry: 'restaurant', ai_faqs: [{ question: 'Hours?', answer: '8 to 10' }], ai_transfer_contacts: [{ name: 'Manager', number: '+251900000001', description: '' }] }), null);
  assert.match(validateBusiness({ ...business, industry: 'bakery' }), /industry/);
  assert.match(validateBusiness({ ...business, ai_faqs: [{ question: 'Hours?', answer: ' ' }] }), /FAQ/);
  assert.match(validateBusiness({ ...business, ai_transfer_contacts: [{ name: 'Manager', number: 'call me', description: '' }] }), /transfer contact/);
});
