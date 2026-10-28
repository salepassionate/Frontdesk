from pathlib import Path

path = Path(r"C:\Users\mmcy\code\AIReceptionist\receptionist\db.py")
code = path.read_text(encoding="utf-8")

old_def = """def build_config(business: dict, hours_rows: list[dict], agent: dict, services: list[dict],
                 faqs: list[dict], items: list[dict], focus_item: dict | None = None,
                 skills: list[dict] | None = None, topics: list[dict] | None = None) -> BusinessConfig:"""

new_def = """def build_config(business: dict, hours_rows: list[dict], agent: dict, services: list[dict],
                 faqs: list[dict], items: list[dict], focus_item: dict | None = None,
                 skills: list[dict] | None = None, topics: list[dict] | None = None,
                 knowledge: list[dict] | None = None) -> BusinessConfig:"""

old_faq = """    faq_entries = [{"question": f["question"], "answer": f["answer"]} for f in faqs]"""
new_faq = """    faq_entries = [{"question": f["question"], "answer": f["answer"]} for f in faqs]
    for k in (knowledge or []):
        faq_entries.append({"question": f"What is your policy or information regarding {k['title']}?", "answer": k["content"]})"""

old_return = """    return business, hours, agent, services, faqs, items, focus_item, skills, topics"""
new_return = """    knowledge = []
    if conn.execute("select to_regclass('business_knowledge') as t").fetchone()["t"] is not None:
        knowledge = conn.execute(
            "select title, content from business_knowledge where business_id = %s and is_active order by sort_order",
            (business_id,),
        ).fetchall()
    return business, hours, agent, services, faqs, items, focus_item, skills, topics, knowledge"""

if old_def in code and old_faq in code and old_return in code:
    code = code.replace(old_def, new_def).replace(old_faq, new_faq).replace(old_return, new_return)
    path.write_text(code, encoding="utf-8")
    print("PATCH DB KNOWLEDGE SUCCESS")
else:
    print("NOT FOUND", old_def in code, old_faq in code, old_return in code)
