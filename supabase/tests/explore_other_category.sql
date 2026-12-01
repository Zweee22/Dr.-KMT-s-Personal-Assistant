-- Disposable database only: after 20261110180000_explore_cms_media.sql (or the live function) and 20261201120000_explore_other_category.sql.
\set ON_ERROR_STOP on
DO $$ DECLARE c jsonb; BEGIN
 c := jsonb_build_object('id','lesson-test','topic','google-maps','language','en','aliases','["Test"]'::jsonb,'reviewDue',to_char(current_date+30,'YYYY-MM-DD'),
   'guide',jsonb_build_object('kind','guide','title','Fixture','question','','notice','',
    'steps',jsonb_build_array(jsonb_build_object('heading','Can you see a result?','instruction','Read the result.',
     'checkpoint',jsonb_build_object('version',1,'noInstruction','Ask for help.','completion',true),
     'sourceIds','[]'::jsonb,'action','none','application','other','visualIntent','none','safetyNote',''))));
 ASSERT public.explore_lesson_structure_valid(c,'lesson-test','en'), 'baseline google-maps valid';
 ASSERT public.explore_lesson_structure_valid(jsonb_set(c,'{topic}','"other"'),'lesson-test','en'), 'other valid';
 ASSERT NOT public.explore_lesson_structure_valid(jsonb_set(c,'{topic}','"bogus"'),'lesson-test','en'), 'unknown still rejected';
 RAISE NOTICE 'other-category checks passed';
END $$;
