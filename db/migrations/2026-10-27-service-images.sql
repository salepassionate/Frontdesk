-- Adds image gallery support to services and template_services
-- Allows local service businesses (auto repair, detailing, dentistry, salons,
-- clinics, real estate) to showcase photo albums and rich visual cards on Telegram and web.

alter table services add column if not exists images text[] not null default '{}';
alter table template_services add column if not exists images text[] not null default '{}';
