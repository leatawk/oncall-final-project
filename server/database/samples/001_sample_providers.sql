-- =====================================================================
-- OnCall — development SAMPLE providers (clearly identified, never real)
--
-- Run with:  npm run db:samples        Remove with:  npm run db:samples:remove
--
-- Every account here has users.is_sample = TRUE. The website shows a
-- "Sample" badge on each one, and none of them can log in.
-- Reviews are created through the real chain (request -> quotation ->
-- completed booking -> review), so every constraint is exercised and the
-- rating numbers are calculated from actual review rows.
-- Coordinates are approximate town centres, good enough for testing.
-- =====================================================================

DO $$
DECLARE
  p            jsonb;
  svc          jsonb;
  av           jsonb;
  rv           jsonb;
  v_pid        bigint;
  v_cid        bigint;
  sub_id       bigint;
  v_req        bigint;
  v_quote      bigint;
  v_booking    bigint;
  pt           geography;
  days_ago     int := 0;
  samples jsonb := $json$[
    {"email":"sample.cedarclean@oncall.test","full_name":"Sample Cedar Clean Co.","display_name":"Cedar Clean Co.","type":"business",
     "city":"Baabda","lat":33.8465027,"lng":35.5454067,"radius":15000,"years":6,
     "bio":"A team of four cleaners handling apartments and offices across Baabda and Hazmieh. We bring our own products and equipment.",
     "services":[{"slug":"cleaning","pricing":"hourly","price":8},{"slug":"deep-cleaning","pricing":"fixed","price":90}],
     "availability":[[1,"08:00","17:00"],[2,"08:00","17:00"],[3,"08:00","17:00"],[4,"08:00","17:00"],[5,"08:00","17:00"],[6,"08:00","13:00"]],
     "reviews":[[5,"On time, thorough and careful with the furniture."],[5,"The deep clean before we moved in was excellent."],[4,"Good work, arrived a little late."]]},

    {"email":"sample.rami.plumbing@oncall.test","full_name":"Sample Rami Haddad","display_name":"Rami Haddad","type":"individual",
     "city":"Hazmieh","lat":33.8540992,"lng":35.5373999,"radius":12000,"years":11,
     "bio":"Independent plumber. Leaks, water heaters, pumps and bathroom fittings. I send a quotation after seeing photos of the problem.",
     "services":[{"slug":"plumbing","pricing":"quote"}],
     "availability":[[1,"09:00","18:00"],[2,"09:00","18:00"],[3,"09:00","18:00"],[4,"09:00","18:00"],[5,"09:00","18:00"],[6,"09:00","13:00"]],
     "reviews":[[5,"Found the leak quickly and explained everything."],[4,"Fair price, clean work."]]},

    {"email":"sample.voltwire@oncall.test","full_name":"Sample Volt & Wire Electric","display_name":"Volt & Wire Electric","type":"business",
     "city":"Beirut (Achrafieh)","lat":33.8869,"lng":35.5196,"radius":10000,"years":9,
     "bio":"Licensed electricians for homes and shops: wiring, breakers, lighting and generator or inverter connections.",
     "services":[{"slug":"electrical-repairs","pricing":"hourly","price":15},{"slug":"maintenance","pricing":"quote"}],
     "availability":[[1,"08:00","18:00"],[2,"08:00","18:00"],[3,"08:00","18:00"],[4,"08:00","18:00"],[5,"08:00","18:00"],[6,"08:00","14:00"]],
     "reviews":[[4,"Solved our breaker problem in one visit."],[5,"Very professional."],[5,"Rewired the kitchen neatly."],[4,"Good, but booking took a few days."]]},

    {"email":"sample.maya.beauty@oncall.test","full_name":"Sample Maya Khoury","display_name":"Maya Khoury","type":"individual",
     "city":"Jounieh","lat":33.9741506,"lng":35.6200633,"radius":20000,"years":7,
     "bio":"Hairdresser and makeup artist for weddings, events and everyday styling. I come to your home with everything needed.",
     "services":[{"slug":"hairdressing","pricing":"fixed","price":25},{"slug":"makeup","pricing":"fixed","price":60}],
     "availability":[[0,"10:00","19:00"],[2,"10:00","19:00"],[3,"10:00","19:00"],[4,"10:00","19:00"],[5,"10:00","19:00"],[6,"10:00","19:00"]],
     "reviews":[[5,"Beautiful bridal makeup that lasted all night."],[5,"Lovely haircut at home, very relaxed."]]},

    {"email":"sample.lina.nails@oncall.test","full_name":"Sample Lina Saad","display_name":"Lina Saad Nails","type":"individual",
     "city":"Beirut (Hamra)","lat":33.8963,"lng":35.4826,"radius":8000,"years":4,
     "bio":"Manicures, pedicures and gel at home. Fully sterilised tools for every appointment.",
     "services":[{"slug":"nails","pricing":"fixed","price":20},{"slug":"personal-beauty","pricing":"quote"}],
     "availability":[[1,"11:00","20:00"],[2,"11:00","20:00"],[3,"11:00","20:00"],[4,"11:00","20:00"],[5,"11:00","20:00"],[6,"11:00","20:00"]],
     "reviews":[[4,"Neat gel nails, will book again."]]},

    {"email":"sample.paws@oncall.test","full_name":"Sample Paws & Co.","display_name":"Paws & Co. Grooming","type":"business",
     "city":"Jdeideh","lat":33.8833,"lng":35.5667,"radius":15000,"years":5,
     "bio":"Mobile grooming van for dogs and cats, plus pet sitting at your home.",
     "services":[{"slug":"pet-grooming","pricing":"fixed","price":35},{"slug":"pet-sitting","pricing":"hourly","price":7}],
     "availability":[[1,"09:00","17:00"],[2,"09:00","17:00"],[3,"09:00","17:00"],[4,"09:00","17:00"],[5,"09:00","17:00"],[6,"09:00","17:00"]],
     "reviews":[[5,"Our dog came back calm and spotless."],[4,"Good grooming, slightly late."],[5,"Gentle with our nervous cat."]]},

    {"email":"sample.karim.dogs@oncall.test","full_name":"Sample Karim Daher","display_name":"Karim Daher","type":"individual",
     "city":"Baabda","lat":33.8335501,"lng":35.5445655,"radius":6000,"years":2,
     "bio":"Morning and evening dog walks around Baabda, and pet sitting when you travel.",
     "services":[{"slug":"dog-walking","pricing":"hourly","price":6},{"slug":"pet-sitting","pricing":"hourly","price":6}],
     "availability":[[0,"07:00","10:00"],[0,"16:00","20:00"],[1,"07:00","10:00"],[1,"16:00","20:00"],[2,"07:00","10:00"],[2,"16:00","20:00"],[3,"07:00","10:00"],[3,"16:00","20:00"],[4,"07:00","10:00"],[4,"16:00","20:00"],[5,"07:00","10:00"],[5,"16:00","20:00"],[6,"07:00","10:00"],[6,"16:00","20:00"]],
     "reviews":[]},

    {"email":"sample.nour.errands@oncall.test","full_name":"Sample Nour Abi Nader","display_name":"Errands by Nour","type":"individual",
     "city":"Beirut","lat":33.8892265,"lng":35.5025585,"radius":10000,"years":3,
     "bio":"Bills, pick-ups, grocery runs and household help for busy families and elderly parents.",
     "services":[{"slug":"errands","pricing":"fixed","price":10},{"slug":"shopping-assistance","pricing":"hourly","price":8},{"slug":"household-assistance","pricing":"hourly","price":7}],
     "availability":[[1,"08:00","16:00"],[2,"08:00","16:00"],[3,"08:00","16:00"],[4,"08:00","16:00"],[5,"08:00","16:00"]],
     "reviews":[[5,"Takes care of my mother's errands every week. Reliable."]]},

    {"email":"sample.bytefix@oncall.test","full_name":"Sample ByteFix Repairs","display_name":"ByteFix Repairs","type":"business",
     "city":"Dbayeh","lat":33.9417,"lng":35.5958,"radius":20000,"years":8,
     "bio":"Laptop, desktop and phone repairs. On-site technical support for homes and small offices.",
     "services":[{"slug":"computer-repair","pricing":"quote"},{"slug":"phone-repair","pricing":"quote"},{"slug":"tech-support","pricing":"hourly","price":12}],
     "availability":[[1,"09:00","19:00"],[2,"09:00","19:00"],[3,"09:00","19:00"],[4,"09:00","19:00"],[5,"09:00","19:00"],[6,"09:00","15:00"]],
     "reviews":[[4,"Replaced my laptop screen in a day."],[4,"Good support for our office network."],[5,"Recovered files I thought were lost."]]},

    {"email":"sample.northline@oncall.test","full_name":"Sample North Line Movers","display_name":"North Line Movers","type":"business",
     "city":"Tripoli","lat":34.4373616,"lng":35.8348551,"radius":40000,"years":12,
     "bio":"Moving teams and trucks for homes and offices in the North. Packing materials available.",
     "services":[{"slug":"moving","pricing":"quote"},{"slug":"furniture-transport","pricing":"quote"},{"slug":"packing","pricing":"hourly","price":10}],
     "availability":[[1,"07:00","17:00"],[2,"07:00","17:00"],[3,"07:00","17:00"],[4,"07:00","17:00"],[5,"07:00","17:00"],[6,"07:00","17:00"]],
     "reviews":[[5,"Moved a full apartment without a scratch."],[4,"Careful team, quotation was clear."]]},

    {"email":"sample.swiftparcels@oncall.test","full_name":"Sample Swift Parcels","display_name":"Swift Parcels","type":"business",
     "city":"Beirut (Mar Mikhael)","lat":33.8975,"lng":35.5225,"radius":25000,"years":1,
     "bio":"Same-day scooter deliveries for documents and small parcels across Greater Beirut.",
     "services":[{"slug":"small-delivery","pricing":"fixed","price":5}],
     "availability":[[1,"08:00","20:00"],[2,"08:00","20:00"],[3,"08:00","20:00"],[4,"08:00","20:00"],[5,"08:00","20:00"],[6,"08:00","20:00"]],
     "reviews":[]},

    {"email":"sample.shinewash@oncall.test","full_name":"Sample Shine Mobile Car Wash","display_name":"Shine Mobile Car Wash","type":"business",
     "city":"Zouk Mikael","lat":33.9667,"lng":35.6167,"radius":15000,"years":4,
     "bio":"Waterless and traditional car washing at your home or office parking.",
     "services":[{"slug":"car-wash","pricing":"fixed","price":15}],
     "availability":[[0,"08:00","18:00"],[1,"08:00","18:00"],[2,"08:00","18:00"],[3,"08:00","18:00"],[4,"08:00","18:00"],[5,"08:00","18:00"],[6,"08:00","18:00"]],
     "reviews":[[5,"Car looked new, done while I was at work."],[5,"Great interior cleaning."],[4,"Good value."]]},

    {"email":"sample.georges.mechanic@oncall.test","full_name":"Sample Georges Rizk","display_name":"Georges Rizk","type":"individual",
     "city":"Hadath","lat":33.8361,"lng":35.5225,"radius":20000,"years":15,
     "bio":"Mobile mechanic: diagnosis, batteries, servicing and roadside help around Baabda district.",
     "services":[{"slug":"mobile-mechanic","pricing":"quote"},{"slug":"car-maintenance","pricing":"quote"},{"slug":"roadside-assistance","pricing":"fixed","price":30}],
     "availability":[[1,"08:00","18:00"],[2,"08:00","18:00"],[3,"08:00","18:00"],[4,"08:00","18:00"],[5,"08:00","18:00"],[6,"08:00","18:00"]],
     "reviews":[[4,"Fixed my car in the parking, no tow needed."],[5,"Honest diagnosis and fair price."]]},

    {"email":"sample.pending.painter@oncall.test","full_name":"Sample Pending Painter","display_name":"Pending Painter","type":"individual",
     "city":"Baabda","lat":33.8440,"lng":35.5430,"radius":10000,"years":3,"status":"pending",
     "bio":"Sample of a provider still waiting for verification. Must NOT appear in search results.",
     "services":[{"slug":"painting","pricing":"quote"}],
     "availability":[[1,"08:00","16:00"]],
     "reviews":[]}
  ]$json$;
BEGIN
  -- One sample customer who "wrote" the sample reviews
  INSERT INTO users (email, password_hash, role, full_name, is_sample)
  VALUES ('sample.customer@oncall.test', '!sample-account-cannot-login', 'customer', 'Sample Customer', TRUE)
  RETURNING id INTO v_cid;
  INSERT INTO customer_profiles (user_id) VALUES (v_cid);

  FOR p IN SELECT * FROM jsonb_array_elements(samples) LOOP
    pt := ST_SetSRID(ST_MakePoint((p->>'lng')::float8, (p->>'lat')::float8), 4326)::geography;

    INSERT INTO users (email, password_hash, role, full_name, is_sample)
    VALUES (p->>'email', '!sample-account-cannot-login', 'provider', p->>'full_name', TRUE)
    RETURNING id INTO v_pid;

    INSERT INTO provider_profiles (user_id, provider_type, display_name, bio, years_experience,
                                   base_location, base_city, verification_status, verified_at)
    VALUES (v_pid, p->>'type', p->>'display_name', p->>'bio', (p->>'years')::smallint,
            pt, p->>'city', COALESCE(p->>'status', 'verified'),
            CASE WHEN COALESCE(p->>'status', 'verified') = 'verified' THEN now() END);

    INSERT INTO provider_service_areas (provider_id, label, center, radius_m)
    VALUES (v_pid, (p->>'city') || ' and surroundings', pt, (p->>'radius')::int);

    FOR svc IN SELECT * FROM jsonb_array_elements(p->'services') LOOP
      SELECT id INTO STRICT sub_id FROM service_subcategories WHERE slug = svc->>'slug';
      INSERT INTO provider_services (provider_id, subcategory_id, pricing_type, base_price)
      VALUES (v_pid, sub_id, svc->>'pricing', (svc->>'price')::numeric);
    END LOOP;

    FOR av IN SELECT * FROM jsonb_array_elements(p->'availability') LOOP
      INSERT INTO provider_availability (provider_id, weekday, start_time, end_time)
      VALUES (v_pid, (av->>0)::smallint, (av->>1)::time, (av->>2)::time);
    END LOOP;

    -- Reviews through the real request -> quotation -> booking chain
    SELECT ps.subcategory_id INTO sub_id FROM provider_services ps WHERE ps.provider_id = v_pid LIMIT 1;
    FOR rv IN SELECT * FROM jsonb_array_elements(p->'reviews') LOOP
      days_ago := days_ago + 3;

      INSERT INTO service_requests (customer_id, subcategory_id, title, description, location, location_label, status)
      VALUES (v_cid, sub_id, 'Sample request', 'Sample request created for development data.', pt, p->>'city', 'booked')
      RETURNING id INTO v_req;

      INSERT INTO quotations (request_id, provider_id, price, proposed_start, proposed_end, status)
      VALUES (v_req, v_pid, 40, now() - make_interval(days => days_ago),
              now() - make_interval(days => days_ago) + interval '2 hours', 'accepted')
      RETURNING id INTO v_quote;

      INSERT INTO bookings (request_id, quotation_id, customer_id, provider_id, scheduled_start, scheduled_end,
                            location, location_label, agreed_price, currency, status, completed_at)
      VALUES (v_req, v_quote, v_cid, v_pid,
              now() - make_interval(days => days_ago), now() - make_interval(days => days_ago) + interval '2 hours',
              pt, p->>'city', 40, 'USD', 'completed', now() - make_interval(days => days_ago) + interval '2 hours')
      RETURNING id INTO v_booking;

      INSERT INTO reviews (booking_id, reviewer_id, provider_id, rating, comment, created_at)
      VALUES (v_booking, v_cid, v_pid, (rv->>0)::smallint, rv->>1,
              now() - make_interval(days => days_ago) + interval '1 day');
    END LOOP;
  END LOOP;

  -- Cached rating aggregates, calculated from the review rows
  UPDATE provider_profiles pp
     SET rating_avg = r.avg_rating, rating_count = r.cnt
    FROM (SELECT provider_id, round(avg(rating)::numeric, 2) AS avg_rating, count(*) AS cnt
            FROM reviews GROUP BY provider_id) r
   WHERE pp.user_id = r.provider_id;
END
$$;
