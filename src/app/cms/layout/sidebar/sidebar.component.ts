import { CommonModule, isPlatformBrowser } from '@angular/common';

import {
  Component,
  OnInit,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';

import {
  Router,
  RouterModule,
  NavigationEnd
} from '@angular/router';

import { filter, finalize } from 'rxjs';

import { LayoutService } from '../services/layout.service';
import { SafeHtmlPipe } from '../../../services/safe-html.pipe';
import { ConfigService } from '../../../services/config.service';
import { CmsApiService } from '../../../services/cms-api-service.service';


@Component({
  selector: 'app-sidebar',
  standalone: true,

  imports: [
    CommonModule,
    RouterModule,
    SafeHtmlPipe
  ],

  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent implements OnInit {

  constructor(
    public router: Router,
    private api: CmsApiService,
    private configService: ConfigService
  ) { }

  private platformId = inject(PLATFORM_ID);

  layout = inject(LayoutService);

  dashboardOpen = signal(true);

  menus: any[] = [];

  roleId = '';

  roleName = "";

  // ===================================================
  // INIT
  // ===================================================

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const userString = localStorage.getItem('user');

    if (!userString) {
      this.menus = [];
      return;
    }

    try {

      const user = JSON.parse(userString);

      this.roleId =
        user?.roleId ??
        user?.RoleId ??
        '';

      const roleNames = [
        user?.roleName,
        user?.RoleName,
        user?.role,
        user?.Role,
        ...(Array.isArray(user?.roles) ? user.roles : []),
        ...(Array.isArray(user?.Roles) ? user.Roles : [])
      ];

      this.roleName = roleNames
        .map((role: any) => {
          if (typeof role === 'string') {
            return role;
          }

          return role?.name ??
            role?.roleName ??
            role?.Name ??
            role?.RoleName ??
            '';
        })
        .find((name: string) =>
          name.trim().toLowerCase() === 'super admin'
        ) ?? '';

      console.log('Logged-in User:', user);
      console.log('Role ID:', this.roleId);
      console.log('Role Name:', this.roleName);

    }
    catch (error) {

      console.error('Unable to parse logged-in user:', error);
      this.menus = [];
      return;

    }

    const config: any = this.configService.get('menus');

    const menuList = Array.isArray(config)
      ? config
      : config?.menus ?? [];

    // Super Admin gets all menus and submenus
    if (this.roleName.trim().toLowerCase() === 'super admin') {

      this.menus = menuList.map((menu: any) => ({
        ...menu,
        expanded: false,
        submenus: [
          ...(menu.submenus ??
            menu.SubMenus ??
            menu.subMenus ??
            [])
        ]
      }));

      this.expandActiveMenu();

    }
    else {

      // Other roles use saved permissions
      if (this.roleId) {
        this.getRolePermissions(this.roleId);
      }
      else {
        this.menus = [];
      }

    }

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd)
      )
      .subscribe(() => {
        this.expandActiveMenu();
      });

  }

  // ===================================================
  // GET ROLE PERMISSIONS
  // ===================================================

  getRolePermissions(roleId: string): void {

    // Clear existing menus
    this.menus = [];

    this.api.GetRequest(
      `RolePermissionManagement?roleId=${encodeURIComponent(roleId)}`
    )
      .pipe(
        finalize(() => {
          console.log('Role permissions loading completed.');
        })
      )
      .subscribe({

        next: (res: any) => {

          console.log('Role Permission API Response:', res);

          const result = res?.data;

          // No saved permissions
          if (!result) {

            console.log('No role permissions found.');
            this.menus = [];
            return;

          }

          const permissionsData =
            result[0].permissions ??
            result[0].Permissions ??
            null;

          console.log(result)
          console.log('PERMISSIONS FROM API:', permissionsData);
          console.log('MENU CONFIGURATION:', this.configService.get('menus'));

          if (!permissionsData) {

            console.log('No permissions configured for this role.');
            this.menus = [];
            return;

          }

         

          try {

            const permissions =
              typeof permissionsData === 'string'
                ? JSON.parse(permissionsData)
                : permissionsData;

            if (!Array.isArray(permissions) || permissions.length === 0) {

              this.menus = [];
              
              return;

            }

           

            // Filter config menus based on role permissions
            this.applyRolePermissions(permissions);

            // Expand active menu after filtering
            this.expandActiveMenu();

          }
          catch (error) {

            console.error('Permission parsing error:', error);
            this.menus = [];

          }

        },

        error: (err: any) => {

          console.error('Get Role Permissions Error:', err);

          this.menus = [];

        }

      });

  }

  // ===================================================
  // APPLY ROLE PERMISSIONS TO CONFIG MENUS
  // ===================================================



  applyRolePermissions(permissions: any[]): void {

    // Normalize routes
    const normalizeRoute = (route: any): string => {
      return String(route ?? '')
        .trim()
        .toLowerCase()
        .replace(/\/+$/, '');
    };

    // Convert IsSelected to boolean
    const toBoolean = (value: any): boolean => {
      return value === true ||
        value === 1 ||
        value === '1' ||
        String(value).toLowerCase() === 'true';
    };

    // Get menu configuration
    const config: any = this.configService.get('menus');

    const menuList = Array.isArray(config)
      ? config
      : config?.menus ?? [];

    // Separate main menu and submenu permissions
    const mainPermissions = permissions.filter((p: any) =>
      toBoolean(p.IsMainMenu ?? p.isMainMenu)
    );

    const subPermissions = permissions.filter((p: any) =>
      !toBoolean(p.IsMainMenu ?? p.isMainMenu)
    );

    // Match permission with configured menu using route or name
    const hasPermission = (
      menu: any,
      permissionList: any[]
    ): boolean => {

      const menuName = String(
        menu.ModuleName ??
        menu.moduleName ??
        menu.name ??
        menu.title ??
        ''
      ).trim().toLowerCase();

      const menuRoute = normalizeRoute(
        menu.routerlink ??
        menu.UIrouterlink ??
        menu.Routerlink ??
        menu.route ??
        menu.Route
      );

      return permissionList.some((permission: any) => {

        if (!toBoolean(
          permission.IsSelected ?? permission.isSelected
        )) {
          return false;
        }

        const permissionName = String(
          permission.ModuleName ??
          permission.moduleName ??
          ''
        ).trim().toLowerCase();

        const permissionRoute = normalizeRoute(
          permission.Route ?? permission.route
        );

        // Route matching first
        if (menuRoute && permissionRoute) {
          return menuRoute === permissionRoute;
        }

        // Name matching when route is empty
        return menuName !== '' &&
          menuName === permissionName;
      });
    };

    // Filter menus
    this.menus = menuList
      .map((menu: any) => {

        const submenus =
          menu.submenus ??
          menu.SubMenus ??
          menu.subMenus ??
          [];

        // Main menu with no children
        if (submenus.length === 0) {

          const isAllowed = hasPermission(
            menu,
            mainPermissions
          );

          if (!isAllowed) {
            return null;
          }

          return {
            ...menu,
            expanded: false,
            submenus: []
          };
        }

        // Filter selected submenus
        const allowedSubmenus = submenus.filter(
          (submenu: any) =>
            hasPermission(submenu, subPermissions)
        );

        // Hide parent if no submenu is selected
        if (allowedSubmenus.length === 0) {
          return null;
        }

        return {
          ...menu,
          expanded: false,
          submenus: allowedSubmenus
        };

      })
      .filter((menu: any) => menu !== null);

    console.log('Filtered Sidebar Menus:', this.menus);
  }



  // ===================================================
  // EXPAND ACTIVE MENU
  // ===================================================

  private expandActiveMenu(): void {

    this.menus.forEach((menu: any) => {

      if (
        menu.routerlink &&
        this.router.isActive(
          menu.routerlink,
          {
            paths: 'exact',
            queryParams: 'ignored',
            fragment: 'ignored',
            matrixParams: 'ignored'
          }
        )
      ) {

        menu.expanded = true;
        return;

      }

      const hasActiveChild = menu.submenus?.some(
        (submenu: any) => {

          return submenu.routerlink &&
            this.router.isActive(
              submenu.routerlink,
              {
                paths: 'subset',
                queryParams: 'ignored',
                fragment: 'ignored',
                matrixParams: 'ignored'
              }
            );

        }
      );

      menu.expanded = !!hasActiveChild;

    });

  }


  // ===================================================
  // TOGGLE MENU
  // ===================================================

  toggle(menu: any): void {

    this.menus.forEach((x: any) => {

      if (x !== menu) {
        x.expanded = false;
      }

    });

    menu.expanded = !menu.expanded;

  }



  // ===================================================
  // MOUSE ENTER
  // ===================================================

  onMouseEnter(): void {

    if (this.layout.sidebarCollapsed()) {
      this.layout.openSidebar();
    }

  }



  // ===================================================
  // MOUSE LEAVE
  // ===================================================

  onMouseLeave(): void {

    if (!this.layout.sidebarCollapsed()) {
      this.layout.closeSidebar();
    }

  }


  // ===================================================
  // CHECK ACTIVE MENU
  // ===================================================

  isMenuActive(menu: any): boolean {

    if (
      menu.routerlink &&
      this.router.isActive(
        menu.routerlink,
        {
          paths: 'exact',
          queryParams: 'ignored',
          fragment: 'ignored',
          matrixParams: 'ignored'
        }
      )
    ) {

      return true;

    }

    return menu.submenus?.some((submenu: any) => {

      return submenu.routerlink &&
        this.router.isActive(
          submenu.routerlink,
          {
            paths: 'subset',
            queryParams: 'ignored',
            fragment: 'ignored',
            matrixParams: 'ignored'
          }
        );

    }) ?? false;

  }

}
