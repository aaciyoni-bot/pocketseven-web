// Club labels come from the club directory. Membership document keys are for navigation only.
window.PocketSevenClubs = {
  async resolve(f, memberships) {
    const unique = new Map();
    for (const membership of memberships) {
      if (membership.status === 'approved' && !membership.removedFromClub && membership.clubId)
        unique.set(membership.clubId, membership);
    }
    const rows = [...unique.values()].sort((a, b) => a.clubId.localeCompare(b.clubId));
    return Promise.all(rows.map(async (member, index) => {
      let club;
      try {
        if (member.clubName?.trim() && member.clubName !== member.clubId) return member;
        const snapshot = await f.getDoc(f.doc(f.db, 'clubs', member.clubId));
        club = snapshot.data();
      } catch { /* Memberships can outlast directory access. */ }
      const name = [club?.name, member.clubName].find(value =>
        typeof value === 'string' && value.trim() && value.trim() !== member.clubId);
      const fallback = member.clubId === 'main' ? 'Main club' : rows.length === 1 ? 'My club' : 'Club ' + (index + 1);
      return {...member, clubName: name?.trim() || fallback};
    }));
  }
};
