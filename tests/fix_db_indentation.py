path = r"C:\Users\mmcy\code\AIReceptionist\receptionist\db.py"
with open(path, "r", encoding="utf-8") as f:
    text = f.read()

target = """        focus_item = conn.execute(
            \"\"\"select id, title, description, price, price_type, features, details from catalog_items
               where id = %s and business_id = %s and status <> 'inactive'\"\"\",
            (item_id, business_id),
        ).fetchone() if item_id else None
    knowledge = []
    if conn.execute("select to_regclass('business_knowledge') as t").fetchone()["t"] is not None:
        knowledge = conn.execute(
            "select title, content from business_knowledge where business_id = %s and is_active order by sort_order",
            (business_id,),
        ).fetchall()
    return business, hours, agent, services, faqs, items, focus_item, skills, topics, knowledge"""

replacement = """        focus_item = conn.execute(
            \"\"\"select id, title, description, price, price_type, features, details from catalog_items
               where id = %s and business_id = %s and status <> 'inactive'\"\"\",
            (item_id, business_id),
        ).fetchone() if item_id else None
        knowledge = []
        if conn.execute("select to_regclass('business_knowledge') as t").fetchone()["t"] is not None:
            knowledge = conn.execute(
                "select title, content from business_knowledge where business_id = %s and is_active order by sort_order",
                (business_id,),
            ).fetchall()
        return business, hours, agent, services, faqs, items, focus_item, skills, topics, knowledge"""

if target in text:
    new_text = text.replace(target, replacement, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(new_text)
    print("SUCCESS: Indentation fixed in db.py")
else:
    print("Target not found; printing lines around 375-395:")
    lines = text.splitlines()
    for idx, line in enumerate(lines[370:395], 371):
        print(f"{idx}: {line}")
