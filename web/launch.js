let incomingFragment = location.hash;
if (incomingFragment) history.replaceState(null, "", location.pathname);
