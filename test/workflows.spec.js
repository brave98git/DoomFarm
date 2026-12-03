const { test, expect } = require("@playwright/test");

async function loginAs(page, phone, password) {
  await page
    .getByRole("textbox", { name: "Mobile number", exact: true })
    .fill(phone);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
}

test("hides dashboard and navigation on login across desktop and mobile", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("opening-intro")).toBeVisible();
  await expect(page.getByText("Sign in to DoomFarm")).toBeVisible({
    timeout: 10000,
  });
  await expect(page.getByTestId("opening-intro")).toHaveCount(0);
  await expect(page.getByText("Farm overview")).toHaveCount(0);
  await expect(page.getByText("Workspace", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Open notifications" }),
  ).toHaveCount(0);
  await expect(page.getByText("Continue to normal dashboard")).toHaveCount(0);
  await expect(page.getByText("Sample data")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Admin panel" })).toHaveCount(
    0,
  );

  // Desktop 1440x960 fits without scroll, and 1280x720 fits Sign in & Create account without scroll
  const fullSignInBox = await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .boundingBox();
  expect(fullSignInBox.y + fullSignInBox.height).toBeLessThanOrEqual(960);

  await page.setViewportSize({ width: 1280, height: 720 });
  const desktopSignInBox = await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .boundingBox();
  expect(desktopSignInBox.y + desktopSignInBox.height).toBeLessThanOrEqual(720);
  await page.getByRole("button", { name: "Create account", exact: true }).first().click();
  const desktopRegBox = await page
    .getByRole("button", { name: "Create account", exact: true })
    .last()
    .boundingBox();
  expect(desktopRegBox.y + desktopRegBox.height).toBeLessThanOrEqual(720);
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();

  // Short mobile viewport (381x597): centered with zero scrolling needed
  await page.setViewportSize({ width: 381, height: 597 });
  await expect(page.getByText("Sign in to DoomFarm")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Farmers" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Bookings" })).toHaveCount(0);
  const mobileMetrics = await page.evaluate(() => {
    const scroller = document.querySelector('[data-testid="page-scroll"]');
    const form = document.querySelector("form");
    const rect = form ? form.getBoundingClientRect() : null;
    return {
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: scroller ? scroller.scrollHeight : document.documentElement.scrollHeight,
      clientHeight: scroller ? scroller.clientHeight : window.innerHeight,
      topGap: rect ? rect.top : 0,
      bottomGap: rect ? window.innerHeight - rect.bottom : 0,
      leftGap: rect ? rect.left : 0,
      rightGap: rect ? window.innerWidth - rect.right : 0,
    };
  });
  expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(381);
  expect(mobileMetrics.scrollHeight).toBeLessThanOrEqual(mobileMetrics.clientHeight + 2);
  expect(Math.abs(mobileMetrics.topGap - mobileMetrics.bottomGap)).toBeLessThanOrEqual(6);
  expect(Math.abs(mobileMetrics.leftGap - mobileMetrics.rightGap)).toBeLessThanOrEqual(4);
  const mobileSignInBox = await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .boundingBox();
  expect(mobileSignInBox.y + mobileSignInBox.height).toBeLessThanOrEqual(597);

  // Small 360px viewport also fits with zero horizontal or vertical overflow
  await page.setViewportSize({ width: 360, height: 640 });
  const signIn360Box = await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .boundingBox();
  expect(signIn360Box.y + signIn360Box.height).toBeLessThanOrEqual(640);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("10-digit phone & password auth, sign out, normal vs admin role separation", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("One-time password")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send OTP" })).toHaveCount(0);

  // Reject < 10 digits
  await loginAs(page, "987654321", "Secret@123");
  await expect(
    page.getByText("Enter a valid 10-digit mobile number."),
  ).toBeVisible();

  // Reject > 10 digits
  await loginAs(page, "98765432101", "Secret@123");
  await expect(
    page.getByText("Enter a valid 10-digit mobile number."),
  ).toBeVisible();

  // Reject wrong password on seeded user
  await loginAs(page, "9822110011", "WrongPass");
  await expect(
    page.getByText("Incorrect mobile number or password."),
  ).toBeVisible();

  // Register new Equipment owner account -> reveals normal dashboard & options
  const freshPhone = "97" + String(Date.now()).slice(-8);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Kiran Shinde");
  await page
    .getByRole("button", { name: "Equipment owner", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Mobile number", exact: true })
    .fill(freshPhone);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("Secret@123");
  await page
    .getByRole("textbox", { name: "Confirm password", exact: true })
    .fill("Mismatch");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .last()
    .click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();

  await page
    .getByRole("textbox", { name: "Confirm password", exact: true })
    .fill("Secret@123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .last()
    .click();

  await expect(page.getByText("Welcome back, Kiran")).toBeVisible();
  await expect(page.getByRole("button", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Admin panel")).toHaveCount(0);

  // Sign out via Profile -> hides dashboard, keeps normal creds saved locally on reload
  await page.getByRole("button", { name: "User profile" }).click();
  await expect(page.getByText("+91 " + freshPhone)).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).last().click();
  await expect(page.getByText("Sign in to DoomFarm")).toBeVisible();
  const signedOutToast = page.getByRole("alert");
  await expect(signedOutToast).toBeVisible();
  const toastBox = await signedOutToast.boundingBox();
  const passBox = await page
    .getByRole("textbox", { name: "Password", exact: true })
    .boundingBox();
  expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(passBox.y);
  await expect(page.getByRole("button", { name: "Dashboard" })).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Mobile number", exact: true }),
  ).toHaveValue(freshPhone);
  await expect(
    page.getByRole("textbox", { name: "Password", exact: true }),
  ).toHaveValue("Secret@123");

  // Sign back in using pre-filled locally stored credentials
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page.getByText("Welcome back, Kiran")).toBeVisible();

  // Sign out and clear saved credentials, then sign in with separate Admin credentials
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Clear saved", exact: true }).click();
  await loginAs(page, "9900112233", "Admin@2026");

  await expect(page.getByText("Administrator workspace")).toBeVisible();
  await page
    .getByRole("button", { name: "Admin panel", exact: true })
    .first()
    .click();
  await expect(page.getByText("Registered users")).toBeVisible();
  await expect(page.getByText("Audit log")).toBeVisible();

  // Sign out as Admin -> hides dashboard and Admin panel, does NOT expose Admin password
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByText("Sign in to DoomFarm")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Password", exact: true }),
  ).toHaveValue("");
  await expect(page.getByRole("button", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByText("Admin panel")).toHaveCount(0);
});

test("full CRUD across farmers, transactions, equipment, bookings & admin schemes", async ({
  page,
}) => {
  await page.goto("/");
  await loginAs(page, "9822110011", "Farmer@123");
  await expect(page.getByText("Welcome back, Rajesh")).toBeVisible();

  // Create, Read, Update, Delete Farmer
  await page.getByText("Add farmer", { exact: true }).click();
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Ganesh Bhosale");
  await page
    .getByRole("textbox", { name: "Phone number", exact: true })
    .fill("9876543210");
  await page
    .getByRole("textbox", { name: "Village", exact: true })
    .fill("Niphad");
  await page
    .getByRole("textbox", { name: "District", exact: true })
    .fill("Nashik");
  await page
    .getByRole("textbox", { name: "State", exact: true })
    .fill("Maharashtra");
  await page
    .getByRole("textbox", { name: "Land area (acres)", exact: true })
    .fill("5");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await page.getByRole("button", { name: "Farmers", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search farmers" })
    .fill("Ganesh Bhosale");
  await expect(page.getByText("Ganesh Bhosale", { exact: true })).toBeVisible();

  // Reload persists both session and newly created farmer
  await page.reload();
  await page.getByRole("button", { name: "Farmers", exact: true }).click();
  await expect(page.getByText("Ganesh Bhosale", { exact: true })).toBeVisible();

  // Update Farmer
  await page.getByText("Ganesh Bhosale", { exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Land area (acres)", exact: true })
    .fill("7.5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Ganesh Bhosale", { exact: true }).click();
  await expect(page.getByText("7.5", { exact: true })).toBeVisible();

  // Delete Farmer
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm delete", exact: true })
    .click();
  await expect(page.getByText("Ganesh Bhosale", { exact: true })).toHaveCount(0);

  // Create, Update, Delete Transaction
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: "Create record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("Organic Compost Purchase");
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Amount (₹)", exact: true })
    .fill("2400");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Organic Compost Purchase").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Amount (₹)", exact: true })
    .fill("2600");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Organic Compost Purchase").click();
  await expect(page.getByText("₹2,600", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm delete", exact: true })
    .click();
  await expect(page.getByText("Organic Compost Purchase")).toHaveCount(0);

  const bookingCustomer = "Mangesh " + String(Date.now()).slice(-4);

  // Booking Request -> Owner Approve -> Payment -> Complete -> Receipt
  await page
    .getByRole("button", { name: "Rental marketplace", exact: true })
    .click();
  await page.getByText("Mahindra 575 DI XP Plus", { exact: true }).click();
  await page.getByRole("button", { name: "Request booking" }).click();
  await page
    .getByRole("textbox", { name: "Customer name" })
    .fill(bookingCustomer);
  await page
    .getByRole("textbox", { name: "Start date" })
    .fill("2027-01-10");
  await page
    .getByRole("textbox", { name: "Return date" })
    .fill("2027-01-11");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await page.getByRole("button", { name: "Bookings", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search bookings" })
    .fill(bookingCustomer);
  await page.getByText(bookingCustomer, { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Rental receipt PDF" }),
  ).toBeVisible();
  await expect(page.getByText("Outstanding balance · ₹850")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Verify Farmer CRUD & Rental Notifications + category filters
  await page.getByRole("button", { name: "Open notifications" }).click();
  const notifScroll = page.getByTestId("page-scroll");
  await expect(notifScroll.getByText("Rental request sent").first()).toBeVisible();
  await expect(notifScroll.getByText("Farmer added").first()).toBeVisible();
  await expect(notifScroll.getByText("Farmer removed").first()).toBeVisible();
  await expect(notifScroll.getByText("Expense recorded").first()).toBeVisible();
  await notifScroll.getByRole("button", { name: "Rentals", exact: true }).click();
  await expect(notifScroll.getByText("Rental request sent").first()).toBeVisible();
  await expect(notifScroll.getByText("Farmer added")).toHaveCount(0);
  await notifScroll.getByRole("button", { name: "Records", exact: true }).click();
  await expect(notifScroll.getByText("Farmer added").first()).toBeVisible();

  // Sign out Farmer and sign in as Equipment owner
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await loginAs(page, "9822110022", "Owner@123");

  // Owner Equipment CRUD
  await page.getByRole("button", { name: "Equipment", exact: true }).click();
  await page.getByRole("button", { name: "Add equipment", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Equipment name", exact: true })
    .fill("Sonalika DI 750");
  await page
    .getByRole("textbox", { name: "Location", exact: true })
    .fill("Nashik");
  await page
    .getByRole("textbox", { name: "Rental rate (₹)", exact: true })
    .fill("900");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Sonalika DI 750").click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm delete", exact: true })
    .click();
  await expect(page.getByText("Sonalika DI 750")).toHaveCount(0);

  // Owner Booking workflow
  await page.getByRole("button", { name: "Bookings", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search bookings" })
    .fill(bookingCustomer);
  await page.getByText(bookingCustomer, { exact: true }).click();
  await page.getByRole("button", { name: "Approve booking" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByText("Outstanding balance · ₹0")).toBeVisible();
  await page.getByRole("button", { name: "Mark active" }).click();
  await page.getByRole("button", { name: "Mark completed" }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Admin Scheme CRUD
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await loginAs(page, "9900112233", "Admin@2026");

  await page
    .getByRole("button", { name: "Admin panel", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Add verified scheme", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Scheme name", exact: true })
    .fill("Kisan Credit Card");
  await page
    .getByRole("textbox", { name: "State", exact: true })
    .fill("All states");
  await page
    .getByRole("textbox", { name: "Official source", exact: true })
    .fill("https://agricoop.gov.in/kcc");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await page
    .getByRole("button", { name: "Government schemes", exact: true })
    .click();
  await page.getByText("Kisan Credit Card", { exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm delete", exact: true })
    .click();
  await expect(page.getByText("Kisan Credit Card", { exact: true })).toHaveCount(
    0,
  );
});

test("filters work across every page", async ({ page }) => {
  await page.goto("/");
  await loginAs(page, "9822110011", "Farmer@123");

  // Farmers filters (including location/village search)
  await page.getByRole("button", { name: "Farmers", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page
    .getByRole("textbox", { name: "Location, village or district" })
    .fill("Pimpalgaon");
  await expect(page.getByText("1 records")).toBeVisible();
  await expect(
    page.getByTestId("page-scroll").getByText("Rajesh Patil"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();

  // Farm & crops search by farmer name + Season filter
  await page.getByRole("button", { name: "Farm & crops", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search farm & crops" })
    .fill("Suresh Jadhav");
  await expect(page.getByText("Sugarcane • Malegaon Block")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Rabi", exact: true }).click();
  await expect(page.getByText("Rabi Onion • Plot 14")).toBeVisible();

  // Rental marketplace filters (Available + Tractor + Max rate)
  await page
    .getByRole("button", { name: "Rental marketplace", exact: true })
    .click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Available", exact: true }).click();
  await page.getByRole("button", { name: "Tractor", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Maximum rate (₹)" })
    .fill("900");
  await expect(page.getByText("Mahindra 575 DI XP Plus")).toBeVisible();
  await expect(page.getByText("John Deere 5050D 4WD")).toHaveCount(0);

  // Transactions filters (Expense + Cash)
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  await page.getByRole("button", { name: "Cash", exact: true }).click();
  await expect(
    page.getByText("Drip Lateral Pipes & Micronutrients"),
  ).toBeVisible();

  // Government schemes bookmark, filter & language switch
  await page
    .getByRole("button", { name: "Government schemes", exact: true })
    .click();
  await page.getByText("Namo Shetkari Mahasanman Nidhi").click();
  const bmBtn = page.getByRole("button", {
    name: /Bookmark scheme|Remove bookmark/,
  });
  await expect(bmBtn).toBeVisible();
  if ((await bmBtn.textContent())?.includes("Remove bookmark")) {
    await bmBtn.click();
  }
  await page
    .getByRole("button", { name: "Bookmark scheme", exact: true })
    .click();
  await page.getByRole("button", { name: "Submitted", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Maharashtra", exact: true }).click();
  await expect(
    page.getByText("Namo Shetkari Mahasanman Nidhi"),
  ).toBeVisible();

  await page.getByText("English", { exact: true }).click();
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(
    page.getByText("सरकारी योजनाएँ", { exact: true }).first(),
  ).toBeVisible();
  await page.getByText("हिन्दी", { exact: true }).click();
  await page.getByRole("button", { name: "English" }).click();

  // Switch to Rental operator to test Equipment & Overdue Booking + Calendar filters
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await loginAs(page, "9822110033", "Operator@123");

  await page.getByRole("button", { name: "Equipment", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Under repair", exact: true }).click();
  await expect(page.getByText("New Holland 3630 TX Plus")).toBeVisible();

  await page.getByRole("button", { name: "Bookings", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Overdue", exact: true }).click();
  await expect(page.getByText("Swaraj 744 FE")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.getByText("Sun", { exact: true })).toBeVisible();
});

test("small mobile viewport UI fits cleanly across all pages without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");

  // Logged-out Login screen fits 360px with no dashboard/navigation
  await expect(page.getByText("Sign in to DoomFarm")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);

  // Sign in on mobile -> dashboard and all options become visible
  await loginAs(page, "9822110011", "Farmer@123");
  await expect(page.getByText("Farm overview")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  const svgBox = await page
    .locator('svg[aria-label="Income and expense trends"]')
    .boundingBox();
  expect(svgBox.width).toBeLessThanOrEqual(340);

  // Open drawer and check Rental marketplace card width
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("button", { name: "Rental marketplace", exact: true })
    .last()
    .click();
  await expect(page.getByText("Mahindra 575 DI XP Plus")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);

  const cardBox = await page
    .getByRole("button", { name: /Mahindra 575 DI XP Plus/ })
    .boundingBox();
  expect(cardBox.width).toBeGreaterThanOrEqual(300);

  // Check Bookings, Reports, Transactions, Government schemes, Notifications, Profile on 360px
  for (const route of [
    "Bookings",
    "Reports",
    "Transactions",
    "Government schemes",
    "Notifications",
    "Profile",
  ]) {
    if (["Bookings", "Profile"].includes(route)) {
      await page.getByRole("button", { name: route, exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.getByRole("button", { name: route, exact: true }).last().click();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }

  // Check Farmers detail modal is compact, opaque white, and centered on mobile
  await page.getByRole("button", { name: "Farmers", exact: true }).click();
  await page.getByText("Rajesh Patil", { exact: true }).click();
  await expect(page.getByText("Pimpalgaon Baswant").last()).toBeVisible();
  const sheetRect = await page.getByTestId("dialog-sheet").boundingBox();
  expect(sheetRect.width).toBeLessThanOrEqual(350);
  expect(sheetRect.height).toBeLessThanOrEqual(Math.round(740 * 0.76));
  const topDialogGap = sheetRect.y;
  const bottomDialogGap = 740 - (sheetRect.y + sheetRect.height);
  const leftDialogGap = sheetRect.x;
  const rightDialogGap = 360 - (sheetRect.x + sheetRect.width);
  expect(Math.abs(topDialogGap - bottomDialogGap)).toBeLessThanOrEqual(8);
  expect(Math.abs(leftDialogGap - rightDialogGap)).toBeLessThanOrEqual(6);
  const modalBg = await page
    .getByText("Pimpalgaon Baswant")
    .last()
    .evaluate((el) => {
      let cur = el;
      while (cur) {
        const bg = getComputedStyle(cur).backgroundColor;
        if (bg === "rgb(255, 255, 255)") return bg;
        cur = cur.parentElement;
      }
      return null;
    });
  expect(modalBg).toBe("rgb(255, 255, 255)");
});

test("syncs new accounts, records, deletes and event notifications across two isolated devices", async ({
  browser,
}) => {
  test.setTimeout(60000);
  const tag = String(Date.now()).slice(-5);
  const crossPhone = "96" + tag + "123";
  const syncedFarmer = "Synced Farmer " + tag;
  const rentalCustomer = "Synced Renter " + tag;

  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  try {
    await Promise.all([pageA.goto("/"), pageB.goto("/")]);

    // 1. Register new account on Device B -> sign in on Device A using synced account
    await pageB.getByRole("button", { name: "Create account", exact: true }).click();
    await pageB
      .getByRole("textbox", { name: "Full name", exact: true })
      .fill("Smita Kale");
    await pageB
      .getByRole("textbox", { name: "Mobile number", exact: true })
      .fill(crossPhone);
    await pageB
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("Secret@123");
    await pageB
      .getByRole("textbox", { name: "Confirm password", exact: true })
      .fill("Secret@123");
    await pageB
      .getByRole("button", { name: "Create account", exact: true })
      .last()
      .click();
    await expect(pageB.getByText("Welcome back, Smita")).toBeVisible();

    await loginAs(pageA, crossPhone, "Secret@123");
    await expect(pageA.getByText("Welcome back, Smita")).toBeVisible();

    // 2. Create a Farmer record on Device A -> appears automatically on Device B via sync
    await pageA.getByText("Add farmer", { exact: true }).click();
    await pageA
      .getByRole("textbox", { name: "Full name", exact: true })
      .fill(syncedFarmer);
    await pageA.getByRole("button", { name: "Save", exact: true }).click();

    await pageB.getByRole("button", { name: "Farmers", exact: true }).click();
    await expect(
      pageB.getByTestId("page-scroll").getByText(syncedFarmer, { exact: true }),
    ).toBeVisible({ timeout: 10000 });

    // Check Profile shows Synced status and Sync now works
    await pageB.getByRole("button", { name: "User profile" }).click();
    await expect(pageB.getByText("Synced", { exact: true })).toBeVisible();
    await pageB.getByRole("button", { name: "Sync now", exact: true }).click();

    // 3. Delete record on Device A -> tombstone removes it from Device B too
    await pageA.getByRole("button", { name: "Farmers", exact: true }).click();
    await pageA
      .getByTestId("page-scroll")
      .getByText(syncedFarmer, { exact: true })
      .click();
    await pageA.getByRole("button", { name: "Delete", exact: true }).click();
    await pageA
      .getByRole("button", { name: "Confirm delete", exact: true })
      .click();

    await pageB.getByRole("button", { name: "Farmers", exact: true }).click();
    await expect(
      pageB.getByTestId("page-scroll").getByText(syncedFarmer, { exact: true }),
    ).toHaveCount(0, { timeout: 10000 });

    // 4. Real-time rental notification sync across Farmer (Device A) and Owner (Device B)
    await pageA.getByRole("button", { name: "Sign out", exact: true }).click();
    await pageB.getByRole("button", { name: "Sign out", exact: true }).click();
    await loginAs(pageA, "9822110011", "Farmer@123");
    await loginAs(pageB, "9822110022", "Owner@123");

    await pageA
      .getByRole("button", { name: "Rental marketplace", exact: true })
      .click();
    await pageA.getByText("Mahindra 575 DI XP Plus", { exact: true }).click();
    await pageA.getByRole("button", { name: "Request booking" }).click();
    await pageA
      .getByRole("textbox", { name: "Customer name" })
      .fill(rentalCustomer);
    await pageA.getByRole("textbox", { name: "Start date" }).fill("2027-02-10");
    await pageA.getByRole("textbox", { name: "Return date" }).fill("2027-02-11");
    await pageA.getByRole("button", { name: "Save", exact: true }).click();

    // Owner on Device B sees synced "New rental request" notification and booking
    await pageB.getByRole("button", { name: "Open notifications" }).click();
    await expect(
      pageB
        .getByTestId("page-scroll")
        .getByText(/requested Mahindra 575 DI XP Plus/)
        .first(),
    ).toBeVisible({ timeout: 10000 });

    await pageB.getByRole("button", { name: "Bookings", exact: true }).click();
    await pageB
      .getByRole("textbox", { name: "Search bookings" })
      .fill(rentalCustomer);
    await pageB.getByText(rentalCustomer, { exact: true }).click();
    await pageB.getByRole("button", { name: "Approve booking" }).click();
    await pageB.getByRole("button", { name: "Record payment" }).click();
    await pageB.getByRole("button", { name: "Save payment" }).click();
    await pageB.getByRole("button", { name: "Close", exact: true }).click();

    // Farmer on Device A receives synced approval & payment notifications
    await pageA.getByRole("button", { name: "Open notifications" }).click();
    await expect(
      pageA
        .getByTestId("page-scroll")
        .getByText(`Mahindra 575 DI XP Plus for ${rentalCustomer} (2027-02-10 to 2027-02-11)`),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      pageA
        .getByTestId("page-scroll")
        .getByText(/received for Mahindra 575 DI XP Plus/)
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Complete booking on Device B so repeat runs do not hit date conflicts
    await pageB.getByText(rentalCustomer, { exact: true }).click();
    await pageB.getByRole("button", { name: "Mark active" }).click();
    await pageB.getByRole("button", { name: "Mark completed" }).click();
    await pageB.getByRole("button", { name: "Close", exact: true }).click();
  } finally {
    await Promise.all([ctxA.close(), ctxB.close()]);
  }
});
