import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { deleteUser, query } from './local'

test('012 AC-11 rejects a non-demo address before provisioning any missing accounts', () => {
  const prefix = randomUUID()
  const emails = ['worker+constancia-demo', 'alba+constancia-demo', 'real']
    .map(role => `${prefix}-${role}@example.test`)
  expect(() => execFileSync(process.execPath, [
    'scripts/seed-demo.mjs', 'local', 'http://localhost:3000', ...emails,
  ], { stdio: 'pipe' })).toThrow(/reserved demo address/)
  expect(query(`select id from auth."user" where email like '${prefix}-%'`)).toEqual([])
})

test('012 AC-5/6/11 fresh and upgraded samples verify and survive two reruns', async () => {
  const helper = '../../scripts/seed-demo-sql.mjs'
  const { seedSql } = await import(helper)
  const emails: string[] = []
  try {
    for (const role of ['worker', 'alba', 'luz']) {
      const email = `${role}-${randomUUID()}+constancia-demo@example.test`
      execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'create',
        '--email', email, '--email-verified'], { input: randomBytes(32).toString('hex') + 'Aa1!', stdio: 'pipe' })
      emails.push(email)
    }
    for (const upgrade of [false, true]) {
      // Other test files commit rows to the same database in parallel. One snapshot for the whole
      // transaction means the "nothing else changed" check sees only what the seed did.
      query(`begin isolation level repeatable read;
        delete from private.pilot_demo_seed;
        ${seedSql}
        insert into public.profile(user_id,name) values ('seed-control','Control'),('seed-client','Client');
        insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
          values ('seed-control','seed-client','Control','active',now());
        set local "request.jwt.claims" = '{"sub":"seed-control"}';
        select public.record_payment(id,12340000,'COP','2026-07-01','cash') from public.link where worker_id='seed-control';

        create temp view controls as
          select to_jsonb(p) as profile, to_jsonb(l) as link, to_jsonb(t) as payment,
            to_jsonb(v) as version, to_jsonb(c) as confirmation
          from public.profile p
          left join public.link l on l.worker_id=p.user_id
          left join public.payment t on t.link_id=l.id
          left join public.payment_version v on v.payment_id=t.id
          left join public.confirmation c on c.version_id=v.id
          where not p.demo;
        create temp table baseline as select * from controls;
        do $test$
        declare
          emails text[] := array[${emails.map(email => `'${email}'`).join(',')}];
          old_cert public.certificate;
          fixture private.pilot_demo_seed;
          token text;
          verified jsonb;
          sample jsonb;
          counts int[] := array[3,4,3,3,4,3];
          dates timestamptz[];
        begin
          select array_agg("createdAt" order by id) into dates from auth."user" where email=any(emails);
          begin
            insert into public.profile(user_id,name)
              select id,'Real' from auth."user" where email=emails[3];
            perform pg_temp.seed_sample(emails);
            raise exception 'non-demo profile accepted';
          exception when insufficient_privilege then
            if sqlerrm <> 'demo_profiles_required' then raise; end if;
          end;
          if ${upgrade} then
            perform private.seed_pilot_demo(emails);
            select c.* into strict old_cert from public.certificate c join private.pilot_demo_seed s on s.certificate_id=c.id;
          end if;
          token := pg_temp.seed_sample(emails);
          select * into strict fixture from private.pilot_demo_seed;
          for i in 1..2 loop
            if pg_temp.seed_sample(emails) is distinct from token then raise exception 'URL changed'; end if;
          end loop;
          if ${upgrade} and not exists(select from public.certificate c where c=old_cert) then
            raise exception 'old snapshot changed';
          end if;
          if exists(table controls except all table baseline) or exists(table baseline except all table controls)
            or dates is distinct from (select array_agg("createdAt" order by id) from auth."user" where email=any(emails))
            then raise exception 'control rows or account ages changed'; end if;

          perform set_config('request.jwt.claims','{}',true);
          verified := public.verify_certificate(token);
          sample := (verified->>'content')::jsonb;
          if (verified @> '{"status":"active","chain_intact":true}') is not true
            or verified->>'digest' is distinct from encode(sha256(convert_to(verified->>'content','UTF8')),'hex')
            or (sample @> '{"demo":"true","worker_name":"Demo Marisol","declared_count":"0","disputed_count":"0",
              "from_date":"2026-06-01","to_date":"2026-11-30","witness_count":"2",
              "witnesses":[{"display_name":"Demo Alba","new_account":"true"},{"display_name":"Demo Doña Luz","new_account":"true"}]}') is not true
            or (sample->>'expires_on')::date - (sample->>'issued_on')::date is distinct from 90
            or jsonb_array_length(sample->'months') is distinct from 6 then raise exception 'invalid sample %',sample; end if;
          for i in 1..6 loop
            if sample->'months'->(i-1) is distinct from jsonb_build_object(
              'month',to_char(date '2026-06-01' + (i-1)*interval '1 month','YYYY-MM'),
              'confirmed_count',counts[i]::text,'totals_minor',jsonb_build_object('COP',(counts[i]*10000000)::text))
              then raise exception 'monthly totals %',sample; end if;
          end loop;
          if (select count(*) from public.payment p join public.link l on l.id=p.link_id where l.worker_id=fixture.accounts[1])
              <> (case when ${upgrade} then 26 else 20 end)
            or (select sum(amount_minor) from public.payment_status where link_id=any(fixture.links) and status='confirmed')
              is distinct from 200000000
            or (select array_agg(paid_on order by paid_on) from public.payment_status where link_id=any(fixture.links)
              and status='confirmed' and currency='COP' and amount_minor=10000000)
              is distinct from array['2026-06-05','2026-06-15','2026-06-25','2026-07-04','2026-07-11','2026-07-18','2026-07-25',
                '2026-08-05','2026-08-15','2026-08-25','2026-09-05','2026-09-15','2026-09-25','2026-10-04','2026-10-11',
                '2026-10-18','2026-10-25','2026-11-05','2026-11-15','2026-11-25']::date[]
            or (select array_agg(l.witness_id order by v.paid_on) from public.payment_status v join public.link l on l.id=v.link_id
              where v.link_id=any(fixture.links) and v.status='confirmed')
              is distinct from array(select fixture.accounts[2+i%2] from generate_series(0,19) i)
            then raise exception 'wrong schedule or duplicate payments'; end if;
          if (select count(*) from public.payment_version where link_id=any(fixture.links)) <> 21
            or not exists(select from public.payment_status a join public.payment_status b using(payment_id)
              join public.confirmation c on c.version_id=b.version_id and c.seen_hash=b.hash
              where a.link_id=fixture.links[2] and a.paid_on='2026-06-15' and a.number=1 and a.author_id='worker'
                and a.amount_minor=11000000 and a.status='superseded' and b.number=2 and b.author_id='witness'
                and b.amount_minor=10000000 and b.status='confirmed' and c.role='worker' and c.decision='confirm')
            then raise exception 'missing correction'; end if;
          perform set_config('request.jwt.claims',jsonb_build_object('sub',fixture.accounts[1])::text,true);
          perform public.revoke_certificate(fixture.certificate_id);
          if pg_temp.seed_sample(emails) is not distinct from token
            or (select count(*) from public.payment where link_id=any(fixture.links)) <> 20 then
            raise exception 'renewal failed';
          end if;
          if (select links from private.pilot_demo_seed) is distinct from fixture.links then
            raise exception 'renewal replaced links';
          end if;
        end $test$;
        rollback;`)
    }
  } finally {
    for (const email of emails) deleteUser(email)
  }
}, 90000)
