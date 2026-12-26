-- 17: sneller zoeken via verwijzingen naar andere tabellen, en auth.uid() één keer per vraag in plaats van per rij.
-- De regels zelf betekenen exact hetzelfde: enkel auth.uid() werd (select auth.uid()). Er verandert geen enkele rij.
create index if not exists berichten_user_id_idx on public.berichten (user_id);
create index if not exists blokkades_geblokkeerd_idx on public.blokkades (geblokkeerd);
create index if not exists gedeelde_notities_door_idx on public.gedeelde_notities (door);
create index if not exists groep_bestanden_door_idx on public.groep_bestanden (door);
create index if not exists groep_leden_user_id_idx on public.groep_leden (user_id);
create index if not exists groep_links_door_idx on public.groep_links (door);
create index if not exists groep_links_groep_id_idx on public.groep_links (groep_id);
create index if not exists groep_taken_door_idx on public.groep_taken (door);
create index if not exists groep_taken_groep_id_idx on public.groep_taken (groep_id);
create index if not exists groep_taken_wie_idx on public.groep_taken (wie);
create index if not exists groep_voorstellen_door_idx on public.groep_voorstellen (door);
create index if not exists groep_voorstellen_groep_id_idx on public.groep_voorstellen (groep_id);
create index if not exists groepen_eigenaar_idx on public.groepen (eigenaar);
create index if not exists meldingen_user_id_idx on public.meldingen (user_id);
create index if not exists rapporten_melder_idx on public.rapporten (melder);
create index if not exists scholen_door_idx on public.scholen (door);

alter policy b_ins on public.berichten
  with check (((user_id = (select auth.uid())) AND intern.lid_van(groep_id) AND (NOT intern.prive_geblokkeerd(groep_id))));
alter policy b_upd on public.berichten
  using (((user_id = (select auth.uid())) OR is_beheerder()))
  with check (((user_id = (select auth.uid())) OR is_beheerder()));
alter policy bl_all on public.blokkades
  using ((user_id = (select auth.uid())))
  with check (((user_id = (select auth.uid())) AND (geblokkeerd <> (select auth.uid()))));
alter policy gn_maak on public.gedeelde_notities
  with check ((intern.lid_van(groep_id) AND (door = (select auth.uid()))));
alter policy gn_pas on public.gedeelde_notities
  using ((intern.lid_van(groep_id) AND ((door = (select auth.uid())) OR (modus = 'bewerken'::text))))
  with check (intern.lid_van(groep_id));
alter policy gn_weg on public.gedeelde_notities
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)));
alter policy gb_nieuw on public.groep_bestanden
  with check (((door = (select auth.uid())) AND intern.lid_van(groep_id) AND ((bericht_id IS NULL) OR (EXISTS ( SELECT 1
   FROM berichten b
  WHERE ((b.id = groep_bestanden.bericht_id) AND (b.user_id = (select auth.uid())) AND (b.groep_id = groep_bestanden.groep_id))))) AND ((taak_id IS NULL) OR (EXISTS ( SELECT 1
   FROM groep_taken t
  WHERE ((t.id = groep_bestanden.taak_id) AND (t.groep_id = groep_bestanden.groep_id)))))));
alter policy gb_weg on public.groep_bestanden
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id) OR is_beheerder()));
alter policy l_del on public.groep_leden
  using (((user_id = (select auth.uid())) OR is_beheerder() OR (EXISTS ( SELECT 1
   FROM groepen g
  WHERE ((g.id = groep_leden.groep_id) AND (g.eigenaar = (select auth.uid())))))));
alter policy l_upd on public.groep_leden
  using ((user_id = (select auth.uid())))
  with check ((user_id = (select auth.uid())));
alter policy gl_maak on public.groep_links
  with check ((intern.lid_van(groep_id) AND (door = (select auth.uid()))));
alter policy gl_weg on public.groep_links
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)));
alter policy gt_maak on public.groep_taken
  with check ((intern.lid_van(groep_id) AND (door = (select auth.uid())) AND ((wie IS NULL) OR intern.lid_van(groep_id))));
alter policy gt_weg on public.groep_taken
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)));
alter policy gv_maak on public.groep_voorstellen
  with check ((intern.lid_van(groep_id) AND (door = (select auth.uid()))));
alter policy gv_pas on public.groep_voorstellen
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)))
  with check (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)));
alter policy gv_weg on public.groep_voorstellen
  using (((door = (select auth.uid())) OR intern.groep_eigenaar(groep_id)));
alter policy g_del on public.groepen
  using (((eigenaar = (select auth.uid())) OR is_beheerder()));
alter policy g_upd on public.groepen
  using ((eigenaar = (select auth.uid())))
  with check ((eigenaar = (select auth.uid())));
alter policy p_ins on public.profielen
  with check ((user_id = (select auth.uid())));
alter policy p_upd on public.profielen
  using ((user_id = (select auth.uid())))
  with check ((user_id = (select auth.uid())));
