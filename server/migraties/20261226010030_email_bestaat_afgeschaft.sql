-- 14: niemand kan nog opvragen of een e-mailadres een account heeft. De telling die daarbij hoorde (intern.email_kijk, enkel aantallen) wordt niet meer gebruikt.
drop function public.email_bestaat(text);
