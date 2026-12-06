"""Resolve one observed direct-chat identifier against local Apple Contacts."""
from contextlib import closing
from pathlib import Path
import re
import sqlite3


def normalized(value):
    value = value.strip()
    if '@' in value:
        return value.casefold()
    if re.fullmatch(r'\+?[0-9 ().-]+', value):
        return re.sub(r'[ ().-]', '', value)
    return value


def lookup(handle, address_book=None):
    root = address_book or Path.home()/'Library/Application Support/AddressBook'
    key = normalized(handle)
    if not key:
        return ''
    names = set()
    try:
        stores = [*root.glob('AddressBook-v*.abcddb'), *root.glob('Sources/*/AddressBook-v*.abcddb')]
        table, field = ('ZABCDEMAILADDRESS','ZADDRESS') if '@' in key else ('ZABCDPHONENUMBER','ZFULLNUMBER')
        for store in stores:
            with closing(sqlite3.connect(store.resolve().as_uri()+'?mode=ro',uri=True)) as db:
                db.create_function('normalized',1,lambda v: normalized(v or ''))
                rows = db.execute(f"""select r.ZFIRSTNAME,r.ZLASTNAME,r.ZORGANIZATION,r.ZME
                    from {table} e join ZABCDRECORD r on e.ZOWNER=r.Z_PK
                    where normalized(e.{field})=?""",(key,))
                for first,last,company,owner in rows:
                    name = ' '.join(v.strip() for v in (first,last) if v and v.strip()) or (company or '').strip()
                    if owner or not name:
                        return ''
                    names.add(name)
    except (OSError, sqlite3.Error):
        return ''
    return sorted(names)[0] if len({n.casefold() for n in names})==1 else ''
