import { test } from 'vitest'
import { query } from './local'

// Roll back fixtures even on success. Run each case with all ten slots available.
function scenario(body: string) {
  query(`do $$
    declare a jsonb; b jsonb; w text; l text; r jsonb;
    begin
      delete from private.live_room;
      a := public.live_room('create');
      w := a->>'token';
      b := public.live_room('join',a->>'code');
      l := b->>'token';
      ${body}
      raise sqlstate 'ZX001';
    exception when sqlstate 'ZX001' then null;
    end $$`)
}

test('AC-1 single use invitation', () => scenario(`
  assert w <> l and (public.live_room('read',w)->>'joined')::boolean;
  begin perform public.live_room('join',a->>'code'); raise exception 'reused';
  exception when insufficient_privilege then null; end;
`))

test('AC-2 current and duplicate confirmation', () => scenario(`
  perform public.live_room('record',w,45000);
  assert public.live_room('read',l)->>'amount' = '45000';
  r := public.live_room('confirm',l,1);
  assert r->>'total' = '45000';
  assert public.live_room('confirm',l,1) = r;
`))

test('AC-3 stale v1 refused, v2 counts once', () => scenario(`
  perform public.live_room('record',w,45000);
  perform public.live_room('correct',l,50000);
  begin perform public.live_room('confirm',w,1); raise exception 'stale';
  exception when sqlstate 'PT409' then assert sqlerrm='payment_changed'; end;
  assert public.live_room('read',w)->>'total' = '0';
  assert public.live_room('confirm',w,2)->>'total' = '50000';
  assert public.live_room('confirm',w,2)->>'total' = '50000';
`))

test('AC-4 role and preset boundaries', () => scenario(`
  assert not has_table_privilege('anon','private.live_room','SELECT,INSERT,UPDATE,DELETE');
  assert has_function_privilege('anon','public.live_room(text,text,integer)','execute');
  assert not has_function_privilege('service_role','public.live_room(text,text,integer)','execute');
  assert not has_function_privilege('authenticated','public.live_room(text,text,integer)','execute');
  begin perform public.live_room('read','bad'); raise exception 'access';
  exception when insufficient_privilege then null; end;
  begin perform public.live_room('record',l,45000); raise exception 'role';
  exception when insufficient_privilege then null; end;
  begin perform public.live_room('record',w,1); raise exception 'preset';
  exception when insufficient_privilege then null; end;
  perform public.live_room('record',w,45000);
  begin perform public.live_room('confirm',w,1); raise exception 'self';
  exception when insufficient_privilege then null; end;
`))

test('AC-5 cap, expiry and heartbeat', () => scenario(`
  for i in 1..9 loop perform public.live_room('create'); end loop;
  begin perform public.live_room('create'); raise exception 'cap';
  exception when sqlstate 'PT429' then null; end;
  update private.live_room set expires_at=now();
  begin perform public.live_room('read',w); raise exception 'expired';
  exception when insufficient_privilege then null; end;
  perform public.heartbeat();
  assert not exists(select from private.live_room);
`))

test('AC-9 reads leave the row untouched and idle rooms free slots before heartbeat', () => scenario(`
  a := public.live_room('create');
  for i in 1..8 loop perform public.live_room('create'); end loop;
  update private.live_room set active_at=now()-interval '3 minutes'
    where invitation=sha256(convert_to(a->>'code','UTF8'));
  begin perform public.live_room('join',a->>'code'); raise exception 'late join';
  exception when insufficient_privilege then null; end;
  perform public.live_room('create');
  update private.live_room set active_at=now()-interval '4 minutes' where witness is not null;
  r := (select to_jsonb(t) || jsonb_build_object('row',ctid) from private.live_room t where witness is not null);
  perform public.live_room('read',w);
  assert r=(select to_jsonb(t) || jsonb_build_object('row',ctid) from private.live_room t where witness is not null);
  update private.live_room set active_at=now()-interval '5 minutes' where witness is not null;
  begin perform public.live_room('read',w); raise exception 'idle';
  exception when insufficient_privilege then null; end;
  perform public.live_room('create');
  perform public.heartbeat();
  assert (select count(*) from private.live_room)=10;
`))

test('AC-10/11 reversed roles and real event times', () => scenario(`
  a := public.live_room('reverse');
  b := public.live_room('join',a->>'code');
  assert (b->>'worker')::boolean and not (a->>'worker')::boolean;
  r := public.live_room('record',b->>'token',50000);
  assert r->>'joinedAt' is not null and r->>'recordedAt' is not null and r->>'correctedAt' is null;
  perform public.live_room('correct',a->>'token',45000);
  r := public.live_room('confirm',b->>'token',2);
  assert r->>'correctedAt' is not null and r->>'confirmedAt' is not null;
`))

test('AC-9 creating a room deletes finished and idle rows without waiting for heartbeat', () => scenario(`
  perform public.live_room('record',w,45000);
  perform public.live_room('confirm',l,1);
  update private.live_room set active_at=now()-interval '5 minutes';
  perform public.live_room('create');
  assert (select count(*) from private.live_room)=1;
`))
