const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
test('generated installer and repeatable atomic upgrade run on an empty database',async t=>{
  const db=new PGlite(); t.after(()=>db.close());
  await db.exec(`create role authenticated; create role anon;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid,bucket_id text,name text); alter table storage.objects enable row level security;`);
  await db.exec(fs.readFileSync('supabase/install.sql','utf8').replace('create extension if not exists "pgcrypto";',''));
  await db.exec(fs.readFileSync('supabase/upgrade-2026-09-14.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/upgrade-2026-09-15.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/upgrade-category-hierarchy.sql','utf8'));
  const result=await db.query('select * from iae_internal.migrations');
  await db.exec(fs.readFileSync('supabase/upgrade-inventory-import.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/upgrade-member-accounts.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/upgrade-size-catalog.sql','utf8'));
  assert.equal(result.rows.length,16);
  assert.ok(result.rows.some(row=>row.version==='202612140001_policy_plans.sql'));
  await db.exec(fs.readFileSync('supabase/upgrade-policy-plans.sql','utf8'));
  assert.equal((await db.query('select * from iae_internal.migrations')).rows.length,16);
  assert.ok(result.rows.some(row=>row.version==='202610060003_size_catalog.sql'));
  assert.equal((await db.query("select public from storage.buckets where id='inventory-documents'")).rows[0].public,false);
  await t.test("all public definer functions have fixed paths and deny anonymous execution", async () => {
    const functions = await db.query(`select proname from pg_proc where pronamespace='public'::regnamespace
      and prosecdef and (has_function_privilege('anon', oid, 'execute')
      or not exists(select 1 from unnest(proconfig) x where x like 'search_path=%'))`);
    assert.deepEqual(functions.rows, []);
  });
  await t.test("the twelve identity checks use statement-level subqueries", async () => {
    const policies = (await db.query("select policyname, concat(qual,with_check) expr from pg_policies where schemaname='public' and concat(qual,with_check) like '%auth.uid()%'")).rows;
    assert.equal(policies.length, 12);
    for (const policy of policies) assert.doesNotMatch(policy.expr.replaceAll('SELECT auth.uid()', ''), /auth\.uid\(\)/, policy.policyname);
  });
});
