import { SearchIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { IconButton } from "../../components/controls";
import { SearchSheet } from "./search-sheet";

/** Finds screens, todos, people and events. */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        label="Search"
        icon={SearchIcon}
        onPress={() => setOpen(true)}
      />
      {open && <SearchSheet onClose={() => setOpen(false)} />}
    </>
  );
}
