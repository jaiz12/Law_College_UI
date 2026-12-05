
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  PLATFORM_ID,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { CmsApiService } from '../../../../../services/cms-api-service.service';
import { ConfigService } from '../../../../../services/config.service';

interface MenuPermission {
  moduleName: string;
  route: string;
  isMainMenu: boolean;
  isSelected: boolean;
  parentModuleName: string | null;
  parentRoute: string | null;
  children: MenuPermission[];
}

interface RolePermissionResponse {
  moduleName: string;
  route: string;
  parentModuleName: string | null;
  parentRoute: string | null;
  isMainMenu: boolean;
  isSelected: boolean;
}

interface RolePermissionApiResponse {
  id?: number;
  roleId?: string;
  RoleId?: string;
  permissions?: string | RolePermissionResponse[];
  Permissions?: string | RolePermissionResponse[];
}

@Component({
  selector: 'app-role-wise-permission-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './role-wise-permission-modal.component.html'
})
export class RoleWisePermissionModalComponent implements OnInit {

  @Input() roleId = '';
  @Input() roleName = '';

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  selectedRoleId = signal('');

  modules = signal<MenuPermission[]>([]);
  search = signal('');

  isLoading = signal(false);
  isSaving = signal(false);

  expandedModules = signal<string[]>([]);

  loggedInId = signal('');

  private platformId = inject(PLATFORM_ID);

  constructor(
    private api: CmsApiService,
    private configService: ConfigService,
    private toastr: ToastrService
  ) { }

  // --------------------------------------------------
  // Filter menus and submenus
  // --------------------------------------------------

  filteredModules = computed(() => {

    const term = this.search().trim().toLowerCase();

    if (!term) {
      return this.modules();
    }

    return this.modules()
      .map(menu => {

        const parentMatches =
          menu.moduleName.toLowerCase().includes(term) ||
          menu.route.toLowerCase().includes(term);

        const matchingChildren = menu.children.filter(child =>
          child.moduleName.toLowerCase().includes(term) ||
          child.route.toLowerCase().includes(term)
        );

        return {
          ...menu,
          children: parentMatches
            ? menu.children
            : matchingChildren
        };

      })
      .filter(menu =>
        menu.moduleName.toLowerCase().includes(term) ||
        menu.route.toLowerCase().includes(term) ||
        menu.children.length > 0
      );

  });

  // --------------------------------------------------
  // Component initialization
  // --------------------------------------------------

  ngOnInit(): void {

    if (isPlatformBrowser(this.platformId)) {

      const userString = localStorage.getItem('user');

      if (userString) {
        try {
          const currentUser = JSON.parse(userString);
          this.loggedInId.set(currentUser?.id ?? '');
        }
        catch (error) {
          console.error('Unable to parse logged-in user:', error);
        }
      }

    }

    this.selectedRoleId.set(this.roleId);

    // Load configuration first
    this.loadMenuConfiguration();

    // Then load saved permissions
    if (this.roleId) {
      this.getRolePermissions(this.roleId);
    }

  }

  // --------------------------------------------------
  // Load menus from config.json
  // --------------------------------------------------

  loadMenuConfiguration(): void {

    const config: any = this.configService.get('menus');

    const menuList = Array.isArray(config)
      ? config
      : config?.menus ?? [];

    const mappedMenus: MenuPermission[] = menuList.map((menu: any) => {

      const moduleName = String(
        menu.name ??
        menu.menuName ??
        menu.MenuName ??
        ''
      );

      const route = String(
        menu.routerlink ??
        menu.UIrouterlink ??
        menu.Routerlink ??
        menu.route ??
        menu.Route ??
        ''
      );

      const submenus =
        menu.submenus ??
        menu.SubMenus ??
        menu.subMenus ??
        [];

      const children: MenuPermission[] = submenus.map((sub: any) => ({

        moduleName: String(
          sub.name ??
          sub.menuName ??
          sub.MenuName ??
          ''
        ),

        route: String(
          sub.routerlink ??
          sub.UIrouterlink ??
          sub.Routerlink ??
          sub.route ??
          sub.Route ??
          ''
        ),

        isMainMenu: false,
        isSelected: false,
        parentModuleName: moduleName,
        parentRoute: route,
        children: []

      }));

      return {
        moduleName,
        route,
        isMainMenu: true,
        isSelected: false,
        parentModuleName: null,
        parentRoute: null,
        children
      };

    });

    this.modules.set(mappedMenus);

  }

  // --------------------------------------------------
  // Get saved role permissions
  // --------------------------------------------------


  getRolePermissions(roleId: string): void {

    // Clear all previous selections before loading
    this.resetPermissions();

    this.isLoading.set(true);

    this.api.GetRequest(
      `RolePermissionManagement?roleId=${encodeURIComponent(roleId)}`
    )
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({

        next: (res: any) => {

          console.log('API Response:', res.data[0]);

          // Get the response object
          const result = res.data[0];

          // No saved data: keep all checkboxes unchecked
          if (!result) {
            console.log('No saved permissions found.');
            this.resetPermissions();
            return;
          }

          // Support both lowercase and uppercase property names
          const permissionsData =
            result.permissions ??
            result.Permissions ??
            null;

          // No permissions in the response
          if (!permissionsData) {
            console.log('No permissions available for this role.');
            this.resetPermissions();
            return;
          }

          try {

            // Convert JSON string into an array
            const permissions: RolePermissionResponse[] =
              typeof permissionsData === 'string'
                ? JSON.parse(permissionsData)
                : permissionsData;

            if (!Array.isArray(permissions) || permissions.length === 0) {
              this.resetPermissions();
              return;
            }

            console.log('Parsed Permissions:', permissions);

            // Apply saved permissions to the menu configuration
            this.applySavedPermissions(permissions);

            console.log('Updated Modules:', this.modules());

          }
          catch (error) {

            console.error('Permission JSON parsing error:', error);

            this.resetPermissions();

            this.toastr.error('Unable to parse saved permissions.');

          }

        },

        error: (err: any) => {

          console.error('Get Role Permissions Error:', err);

          this.resetPermissions();

          this.toastr.error('Unable to load role permissions.');

        }

      });

  }


  // --------------------------------------------------
  // Apply saved permissions to menus
  // --------------------------------------------------
  applySavedPermissions(
    permissions: RolePermissionResponse[]
  ): void {

    if (!Array.isArray(permissions)) {
      this.resetPermissions();
      return;
    }

    // Normalize routes to avoid case and trailing slash mismatches
    const normalizeRoute = (route: unknown): string => {

      const value = String(route ?? '')
        .trim()
        .toLowerCase()
        .replace(/\/+$/, '');

      return value || '/';

    };

    // Safely convert saved checkbox values to boolean
    const toBoolean = (value: any): boolean => {

      return value === true ||
        value === 1 ||
        value === '1' ||
        String(value).toLowerCase() === 'true';

    };

    // Create route-wise permission lookup
    const savedPermissions = new Map<string, boolean>();

    permissions.forEach((permission: any) => {

      const route = normalizeRoute(
        permission.route ?? permission.Route
      );

      const selected = toBoolean(
        permission.isSelected ?? permission.IsSelected
      );

      if (route) {
        savedPermissions.set(route, selected);
      }

    });

    // Apply saved permissions to config menus
    this.modules.update(menus => {

      return menus.map(menu => {

        const menuRoute = normalizeRoute(menu.route);

        const mainMenuSelected =
          savedPermissions.get(menuRoute) ?? false;

        // Apply saved permissions to children
        const updatedChildren = menu.children.map(child => {

          const childRoute = normalizeRoute(child.route);

          return {
            ...child,

            isSelected:
              savedPermissions.get(childRoute) ?? false

          };

        });

        // Parent checkbox is selected only when all children are selected
        const parentSelected = updatedChildren.length > 0
          ? updatedChildren.every(child => child.isSelected)
          : mainMenuSelected;

        console.log(menu, parentSelected, updatedChildren)
        return {

          ...menu,

          isSelected: parentSelected,

          children: updatedChildren

        };

      });

    });

  }


  resetPermissions(): void {

    this.modules.update(menus =>
      menus.map(menu => ({

        ...menu,

        isSelected: false,

        children: menu.children.map(child => ({
          ...child,
          isSelected: false
        }))

      }))
    );

  }

  // --------------------------------------------------
  // Main menu checkbox
  // --------------------------------------------------

  toggleMainMenu(
    menu: MenuPermission,
    checked: boolean
  ): void {

    this.modules.update(menus =>

      menus.map(item => {

        if (!this.isSameMenu(item, menu)) {
          return item;
        }

        return {
          ...item,
          isSelected: checked,

          children: item.children.map(child => ({
            ...child,
            isSelected: checked
          }))
        };

      })

    );

  }

  // --------------------------------------------------
  // Individual submenu checkbox
  // --------------------------------------------------

  toggleSubMenu(
    menu: MenuPermission,
    child: MenuPermission,
    checked: boolean
  ): void {

    this.modules.update(menus =>

      menus.map(item => {

        if (!this.isSameMenu(item, menu)) {
          return item;
        }

        const children = item.children.map(sub =>

          this.isSameMenu(sub, child)
            ? {
              ...sub,
              isSelected: checked
            }
            : sub

        );

        return {
          ...item,

          isSelected: children.length > 0
            ? children.every(sub => sub.isSelected)
            : item.isSelected,

          children
        };

      })

    );

  }

  // --------------------------------------------------
  // Compare menu entries
  // --------------------------------------------------

  private isSameMenu(
    a: MenuPermission,
    b: MenuPermission
  ): boolean {

    if (a.route && b.route) {
      return a.route.toLowerCase() === b.route.toLowerCase();
    }

    return a.moduleName.toLowerCase() === b.moduleName.toLowerCase();

  }

  // --------------------------------------------------
  // Main menu checkbox state
  // --------------------------------------------------

  isMainMenuSelected(menu: MenuPermission): boolean {
    return menu.isSelected;
  }

  // --------------------------------------------------
  // Select all / Clear all
  // --------------------------------------------------

  selectAllPermissions(checked: boolean): void {

    this.modules.update(menus =>

      menus.map(menu => ({

        ...menu,
        isSelected: checked,

        children: menu.children.map(child => ({
          ...child,
          isSelected: checked
        }))

      }))

    );

  }

  // --------------------------------------------------
  // Expand / Collapse menus
  // --------------------------------------------------

  toggleExpand(menu: MenuPermission): void {

    const key = this.getMenuKey(menu);

    this.expandedModules.update(items =>

      items.includes(key)
        ? items.filter(item => item !== key)
        : [...items, key]

    );

  }

  isExpanded(menu: MenuPermission): boolean {

    return this.expandedModules().includes(
      this.getMenuKey(menu)
    );

  }

  private getMenuKey(menu: MenuPermission): string {
    return menu.route || menu.moduleName;
  }

  // --------------------------------------------------
  // Selected count / Total count
  // --------------------------------------------------

  getSelectedCount(): number {

    return this.modules().reduce((total, menu) => {

      const parentCount = menu.isSelected ? 1 : 0;

      const childCount = menu.children.filter(
        child => child.isSelected
      ).length;

      return total + parentCount + childCount;

    }, 0);

  }

  getTotalCount(): number {

    return this.modules().reduce(

      (total, menu) =>
        total + 1 + menu.children.length,

      0

    );

  }

  // --------------------------------------------------
  // Save role permissions
  // --------------------------------------------------

  savePermissions(): void {

    const roleId = this.selectedRoleId();

    if (!roleId) {
      this.toastr.warning('Please select a role.');
      return;
    }

    const permissions: RolePermissionResponse[] = [];

    this.modules().forEach(menu => {

      // Main menu
      permissions.push({

        moduleName: menu.moduleName,
        route: menu.route,
        parentModuleName: null,
        parentRoute: null,
        isMainMenu: true,

        isSelected: menu.children.length > 0
          ? menu.children.every(child => child.isSelected)
          : menu.isSelected

      });

      // Submenus
      menu.children.forEach(child => {

        permissions.push({

          moduleName: child.moduleName,
          route: child.route,
          parentModuleName: menu.moduleName,
          parentRoute: menu.route,
          isMainMenu: false,
          isSelected: child.isSelected

        });

      });

    });

    const payload = {

      roleId,
      permissions,

      createdBy: this.loggedInId(),
      updatedBy: this.loggedInId()

    };

    this.isSaving.set(true);

    this.api.PostRequest(
      'RolePermissionManagement',
      payload
    )
      .pipe(
        finalize(() => this.isSaving.set(false))
      )
      .subscribe({

        next: (res: any) => {

          console.log('Save Role Permissions Response:', res);

          // Supports DataResponse and returnvalue response formats
          const isSuccess =
            res?.isSucceeded === true ||
            res?.IsSucceeded === true ||
            res?.returnvalue === 1 ||
            res?.ReturnValue === 1;

          if (isSuccess) {

            this.toastr.success(
              res?.message ??
              res?.Message ??
              'Permissions saved successfully.'
            );

            this.saved.emit();

          }
          else {

            this.toastr.error(
              res?.message ??
              res?.Message ??
              'Unable to save permissions.'
            );

          }

        },

        error: (err: any) => {

          console.error('Save Role Permissions Error:', err);

          this.toastr.error(
            err?.error?.message ??
            'Something went wrong while saving permissions.'
          );

        }

      });

  }

  // --------------------------------------------------
  // Close modal
  // --------------------------------------------------

  closeModal(): void {

    if (this.isSaving()) {
      return;
    }

    this.closed.emit();

  }

}
