"""Write portable intention records and their evidence as CSV, JSON and SQLite."""
import csv
import io
import json

def export(site,rows,content,write):
    exports = site/'assets/intentions'
    exports.mkdir(exist_ok=True,parents=True)
    write(exports/'intentions.json',content.encode())
    output = io.StringIO()
    csv_rows = csv.DictWriter(output,lineterminator='\n',fieldnames=list(rows[0]) if rows else ['id','label'])
    csv_rows.writeheader()
    for row in rows:
        csv_rows.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,list) else v for k,v in row.items()})
    write(exports/'intentions.csv',output.getvalue().encode())
    return exports
