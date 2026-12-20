-- The site's Markdown has no italics: drop the asterisks around the exchange-rate note.
update public.news_posts
set body = replace(body, '*Prices are US market prices converted at R17.72 to the dollar, with the dollar figure in brackets. South African prices can differ.*',
                         'Prices are US market prices converted at R17.72 to the dollar, with the dollar figure in brackets. South African prices can differ.')
where body like '%*Prices are US market prices converted%';
