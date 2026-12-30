import { PGlite } from '@electric-sql/pglite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('PostgreSQL • migrations, troca de identidade, RLS, revisões e rollback', async () => {
  const db = new PGlite()
  try {
    const one = '00000000-0000-4000-8000-000000000001',
      two = '00000000-0000-4000-8000-000000000002'
    // Contratos do esquema auth necessários às políticas. Nenhum token real.
    await db.exec(`
      create role authenticated;
      create role anon;
      create schema auth;
      grant usage on schema auth to authenticated,anon;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create table auth.identities(user_id uuid,provider text,identity_data jsonb);
      create function auth.uid() returns uuid stable language sql as $$select nullif(current_setting('test.subject',true),'')::uuid$$;
      create function auth.jwt() returns jsonb stable language sql as $$select '{"app_metadata":{"provider":"google"},"user_metadata":{"full_name":"Teste"}}'::jsonb$$;
      insert into auth.users values ('${one}','owner@example.com',now()),('${two}','other@example.com',now());
      insert into auth.identities select id,'google',jsonb_build_object('email',email) from auth.users;
    `)
    const run = async (file) => db.exec(await fs.readFile('supabase/migrations/' + file, 'utf8'))
    await run('0001_profiles.sql')
    await run('0002_personal.sql')
    const value = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0]
    const payload = {
      theme: 'ink',
      zone: 'America/Sao_Paulo',
      items: [
        {
          id: 'a',
          kind: 'anime',
          title: 'Teste',
          status: 1,
          score: 9,
          favorite: true,
          episodes: [1, 4],
          volumes: [],
          collections: ['A', 'B'],
        },
        {
          id: 'm',
          kind: 'manga',
          title: 'Livro',
          score: 0,
          status: 1,
          favorite: false,
          episodes: [],
          volumes: [{ id: 'file', page: 6, marks: [1] }],
          collections: [],
        },
      ],
      history: [{ id: 'm', title: 'Livro', time: 10, action: 'adicionado' }],
    }
    await db.exec(`set role authenticated;set test.subject='${one}';`)
    assert.equal(await value('select public.is_yomi_owner()'), false)
    await db.exec(
      "reset role; insert into private.yomi_owner(email) values('owner@example.com');set role authenticated",
    )
    const save = (version, p) => value('select public.save_yomi($1,$2)', [version, JSON.stringify(p)])
    assert.equal(await save(0, payload), 1)
    await db.exec('reset role')
    await run('0003_library.sql')
    await db.exec('set role authenticated')
    const read = () => value('select public.load_yomi()')
    assert.deepEqual((await read()).data, payload)
    assert.equal(await save(0, payload), null)
    assert.equal(await save(1, payload), 2)
    await assert.rejects(save(2, { ...payload, items: [{ ...payload.items[0], score: 42 }] }))
    assert.deepEqual(await read(), { revision: 2, data: payload })
    assert.equal(await value('select theme from user_settings'), 'ink')
    await assert.rejects(db.exec('select * from private.yomi_owner'))
    await assert.rejects(db.exec("select private.yomi_split(auth.uid(), '{}'::jsonb)"))
    assert.equal(await value("select count(*)::int from pg_proc where pronamespace='public'::regnamespace and prosecdef"),0)
    await db.exec(`set test.subject='${two}'`)
    assert.equal(await read(), null)
    for (const t of [
      'profiles',
      'user_settings',
      'personal_library',
      'yomi_entries',
      'yomi_episodes',
      'yomi_volumes',
      'yomi_collections',
      'yomi_events',
    ]) {
      assert.equal(await value('select count(*)::int from public.' + t), 0)
    }
    await assert.rejects(save(0, payload))
    await assert.rejects(db.exec('delete from public.yomi_entries'))
    await db.exec('reset role;set role anon')
    await assert.rejects(db.exec('select public.is_yomi_owner()'))
    await assert.rejects(read())
    await assert.rejects(save(2, payload))
  } finally {
    await db.close()
  }
})
